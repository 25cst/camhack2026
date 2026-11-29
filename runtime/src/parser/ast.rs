use std::collections::HashMap;

use super::common::*;
use super::lex::{Token, TokenData};
use crate::definitions::*;
use super::lex::TokenData::*;

pub type Error = ErrorWithRegion<ErrorCat>;
#[derive(Debug, Clone)]
pub enum ErrorCat {
    ExpectedProc,
    ExpectedIdent,
    UnexpectedEof,
    ExpectedToken(TokenData),
    IllegalSmt,
    IllegalExpr,
    DuplicateFunction,
    ExpectedBlockOrElif,
    RegDisabled
}
impl ErrorData for ErrorCat {}

pub fn tokens_to_ast(tokens: Vec<Token>, flags: Flags) -> Result<Program, Error> {
    AstGen::new(tokens, flags).run()
}

struct AstGen {
    tokens: Vec<Token>,
    flags: Flags,
}

impl AstGen {
    pub fn new(tokens: Vec<Token>, flags: Flags) -> Self {
        Self { tokens, flags }
    }

    pub fn run(&self/* no reason for gluttony due to lack of mutable state*/) -> Result<Program, Error> {
        let mut i = 0usize;
        let mut funcs = HashMap::new();
        let mut consts = HashMap::new();
        while !self.eof(i) {
            i = self.parse_toplevel(i, &mut funcs, &mut consts)?;
        }
        Ok(Program::new(funcs, consts))
    }

    fn parse_toplevel(&self, i: usize, funcs: &mut HashMap<StringChunk, Procedure>, 
            consts: &mut HashMap<StringChunk, (u64, StringExpr)>) -> Result<usize, Error> {
        match self.must_consume_ex(i)? {
            (mut i, t, Ident(s)) if s == "const" => {
                if let Some(Ident(name)) = self.get(i).map(|d| &d.data) {
                    i += 1;
                    let i = self.expect_consume_t(i, Assign)?;
                    let (i, expr) = self.parse_string_expr(i)?;
                    let name_chunk = StringChunk::new(name.clone());
                    if consts.contains_key(&name_chunk) {
                        return ErrorCat::DuplicateFunction.with(self.get(i).map(|t| t.region).unwrap_or(Region::new(0, 0))).into();
                    }
                    consts.insert(name_chunk, (t.lineno as u64, expr));
                    Ok(i)
                } else {
                    ErrorCat::ExpectedIdent.with(t.region).into()
                }
            }
            _ => {
                let (i2, name, p) = self.parse_procedure(i)?;
                if funcs.contains_key(&name) {
                    return ErrorCat::DuplicateFunction.with(self.get(i).map(|t| t.region).unwrap_or(Region::new(0, 0))).into();
                }
                funcs.insert(name, p);
                Ok(i2)
            }
        }
    }

    fn parse_procedure(&self, mut i: usize) -> Result<(usize, StringChunk, Procedure), Error> {
        let (i2, ident) = self.must_consume(i)?;
        if let Ident(name) = &ident.data {
            i = i2;
            let (i, block) = self.parse_block(i)?;
            return Ok((i, StringChunk::new(name.clone()), Procedure::new(block)));
        }
        return ErrorCat::ExpectedProc.with(ident.region).into();
    }

    fn parse_block(&self, i: usize) -> Result<(usize, Statement), Error> {
        let (mut i, lbr_tok) = self.expect_consume_t_ex(i, LBrace)?;
        let mut smts = Vec::new();
        while self.get(i).map(|v| &v.data) != Some(&RBrace) {
            let (i2, smt) = self.parse_smt(i)?;
            i = i2;
            smts.push(smt);
        }
        i = self.expect_consume_t(i, RBrace)?;
        Ok((
            i,
            Statement::new(
                /*ffs use usize*/ lbr_tok.lineno as u64,
                StatementVariant::Compound(smts),
            ),
        ))
    }

    fn parse_smt(&self, i: usize) -> Result<(usize, Statement), Error> {
        let (mut i, t) = self.must_consume(i)?;
        // F*** this data structure!!! Why does If not get Vec<Statement> as a block! ffs
        match &t.data {
            Ident(s) if s == "if" => {
                let (i, expr) = self.parse_number_expr(i)?;
                let (mut i, if_block) = self.parse_block(i)?;
                // ! else if?
                let (i, else_block) =
                    if self.get(i).map(|v| &v.data) == Some(&Ident("else".to_string())) {
                        i += 1;
                        // either 'else {' or 'else if ...'
                        if let Ok(_discard) = self.expect_consume_t(i, Ident("if".to_string())) {
                            self.parse_smt(i)?  // Dirty/cool hack: pretend it's else { if ...... }
                        } else {
                            let _discard = self.expect_consume(i, LBrace, ErrorCat::ExpectedBlockOrElif)?;
                            self.parse_block(i)?
                        }
                    } else {
                        // Assume phantom else to be the line below last token of if-block i.e. '}'
                        let lineno = self.get(i - 1).map(|t| t.lineno).unwrap_or(0);
                        (
                            i,
                            Statement::new(
                                lineno as u64, /* ffs */
                                StatementVariant::Compound(Vec::new()),
                            ),
                        )
                    };
                Ok((
                    i,
                    Statement::new(
                        if_block.line(),
                        StatementVariant::If(expr, Box::new(if_block), Box::new(else_block)),
                    ),
                ))
            }
            Ident(s) if s == "reg" => {
                let i = self.expect_consume_t(i, Assign)?;
                let (i, expr) = self.parse_number_expr(i)?;
                if self.flags.disable_reg {
                    ErrorCat::RegDisabled.with(t.region).into()
                } else {
                    Ok((
                        i,
                        Statement::new(
                            t.lineno as u64, /* ffs */
                            StatementVariant::Store(expr),
                        ),
                    ))
                }
            }
            Ident(s) if s == "send" => {
                let (i, expr) = self.parse_string_expr(i)?;
                Ok((
                    i,
                    Statement::new(t.lineno as u64 /* ffs */, StatementVariant::Send(expr)),
                ))
            }
            Ident(s) if s == "print" => {
                let (i, expr) = self.parse_string_expr(i)?;
                Ok((
                    i,
                    Statement::new(t.lineno as u64 /* ffs */, StatementVariant::Print(expr)),
                ))
            }
            Ident(s) if s == "debug" => {
                let (i, expr) = self.parse_string_expr(i)?;
                Ok((
                    i,
                    Statement::new(t.lineno as u64 /* ffs */, StatementVariant::Debug(expr)),
                ))
            }
            Ident(s) if s == "invoke" => {
                let (i2, ident) = self.must_consume(i)?;
                if let Ident(name) = &ident.data {
                    i = i2;
                    Ok((
                        i,
                        Statement::new(
                            ident.lineno as u64, /* ffs */
                            StatementVariant::Invoke(StringChunk::new(name.clone())),
                        ),
                    ))
                } else {
                    ErrorCat::ExpectedIdent.with(ident.region).into()
                }
            }
            _ => ErrorCat::IllegalSmt.with(t.region).into(),
        }
    }

    // Expression operator precedence, most to least binding:
    // 1. grouping () {}
    // 2. + - ~ ! (unary)
    // 3. * / % << >> >>>
    // 4. + -
    // 5. & (bitwise)
    // 6. ^ (bitwise)
    // 7. | (bitwise)
    // 8. comparisons  <- Note: this is quite unusual but makes sense given we only allow int comparisons
    // 9. .. (concat)
    fn parse_number_expr(&self, i: usize) -> Result<(usize, NumberExpr), Error> {
        let (mut i, mut expr) = self.parse_number_bitor(i)?;
        // Omega Crazy Rust syntax omg what?!
        while let Some((i2, _t, td @ (Eq | Neq | Gt | Lt | Le | Ge))) = self.maybe_consume(i) {
            i = i2;
            let (i2, expr_inner) = self.parse_number_bitor(i)?;
            i = i2;
            expr = match td {
                Eq => NumberExpr::Eq(Box::new(expr), Box::new(expr_inner)),
                Neq => NumberExpr::Neq(Box::new(expr), Box::new(expr_inner)),
                Lt => NumberExpr::Lt(Box::new(expr), Box::new(expr_inner)),
                Gt => NumberExpr::Gt(Box::new(expr), Box::new(expr_inner)),
                Le => NumberExpr::Leq(Box::new(expr), Box::new(expr_inner)),
                Ge => NumberExpr::Geq(Box::new(expr), Box::new(expr_inner)),
                _ => expr,  // would like to unreachable!() here but policy is that we should not panic
            };
        }
        Ok((i, expr))
    }
    fn parse_number_bitor(&self, i: usize) -> Result<(usize, NumberExpr), Error> {
        let (mut i, mut expr) = self.parse_number_bitxor(i)?;
        // Omega Crazy Rust syntax omg what?!
        while let Some((i2, _t, Bitor)) = self.maybe_consume(i) {
            i = i2;
            let (i2, expr_inner) = self.parse_number_bitxor(i)?;
            i = i2;
            expr = NumberExpr::BitwiseOr(Box::new(expr), Box::new(expr_inner));
        }
        Ok((i, expr))
    }
    fn parse_number_bitxor(&self, i: usize) -> Result<(usize, NumberExpr), Error> {
        let (mut i, mut expr) = self.parse_number_bitand(i)?;
        // Omega Crazy Rust syntax omg what?!
        while let Some((i2, _t, Bitxor)) = self.maybe_consume(i) {
            i = i2;
            let (i2, expr_inner) = self.parse_number_bitand(i)?;
            i = i2;
            expr = NumberExpr::BitwiseXor(Box::new(expr), Box::new(expr_inner));
        }
        Ok((i, expr))
    }
    fn parse_number_bitand(&self, i: usize) -> Result<(usize, NumberExpr), Error> {
        let (mut i, mut expr) = self.parse_number_addsub(i)?;
        // Omega Crazy Rust syntax omg what?!
        while let Some((i2, _t, Bitand)) = self.maybe_consume(i) {
            i = i2;
            let (i2, expr_inner) = self.parse_number_addsub(i)?;
            i = i2;
            expr = NumberExpr::BitwiseAnd(Box::new(expr), Box::new(expr_inner));
        }
        Ok((i, expr))
    }
    fn parse_number_addsub(&self, i: usize) -> Result<(usize, NumberExpr), Error> {
        let (mut i, mut expr) = self.parse_expr_term(i)?;
        // Omega Crazy Rust syntax omg what?!
        while let Some((i2, _t, td @ (Plus | Minus))) = self.maybe_consume(i) {
            i = i2;
            let (i2, expr_inner) = self.parse_expr_term(i)?;
            i = i2;
            expr = if td == &Plus {
                NumberExpr::Add(Box::new(expr), Box::new(expr_inner))
            } else {
                NumberExpr::Sub(Box::new(expr), Box::new(expr_inner))
            };
        }
        Ok((i, expr))
    }
    fn parse_expr_term(&self, i: usize) -> Result<(usize, NumberExpr), Error> {
        let (mut i, mut expr) = self.parse_maybe_unary_chain(i)?;
        // Omega Crazy Rust syntax omg what?!
        while let Some((i2, _t, td @ (Times | Divide | Modulo | ShiftLeft | ShiftRight | SignedShiftRight))) = self.maybe_consume(i) {
            i = i2;
            let (i2, expr_inner) = self.parse_maybe_unary_chain(i)?;
            i = i2;
            expr = match td {
                ShiftLeft => NumberExpr::ShiftLeft(Box::new(expr), Box::new(expr_inner)),
                ShiftRight => NumberExpr::ShiftRight(Box::new(expr), Box::new(expr_inner)),
                SignedShiftRight => NumberExpr::SignedShiftRight(Box::new(expr), Box::new(expr_inner)),
                Times => NumberExpr::Mul(Box::new(expr), Box::new(expr_inner)),
                Divide => NumberExpr::Div(Box::new(expr), Box::new(expr_inner)),
                Modulo => NumberExpr::Mod(Box::new(expr), Box::new(expr_inner)),
                _ => expr
            };
        }
        Ok((i, expr))
    }
    fn parse_maybe_unary_chain(&self, mut i: usize) -> Result<(usize, NumberExpr), Error> {
        let mut unaries = Vec::new();
        while let Some((i2, _t, td @ (Plus | Minus | Bitnot | Not))) = self.maybe_consume(i) {
            i = i2;
            unaries.push(td);
        }
        let (i, mut expr) = self.parse_expr_grouping_or_atom(i)?;
        // Now apply the unaries to the inner expr in last-first order (last applied first to arg)
        for u in unaries.into_iter().rev() {
            let zero = NumberExpr::Literal(NumberChunk::new(0));
            expr = match u {
                Plus => NumberExpr::Add(Box::new(zero), Box::new(expr)),
                Minus => NumberExpr::Sub(Box::new(zero), Box::new(expr)),
                Bitnot => NumberExpr::BitwiseNot(Box::new(expr)),
                Not => NumberExpr::LogicalNot(Box::new(expr)),
                _ => expr,
            };
        }
        Ok((i, expr))
    }
    fn parse_expr_grouping_or_atom(&self, i: usize) -> Result<(usize, NumberExpr), Error> {
        match self.must_consume_ex(i)? {
            (i, _t, LPar) => {
                let (i, ex) = self.parse_number_expr(i)?;
                let i = self.expect_consume_t(i, RPar)?;
                Ok((i, ex))
            }
            (i, _, Number(n)) => Ok((i, NumberExpr::Literal(NumberChunk::new(*n)))),
            (i, t, Ident(s)) if s == "reg" => {
                if self.flags.disable_reg {
                    ErrorCat::RegDisabled.with(t.region).into()
                } else {
                    Ok((i, NumberExpr::Reg))
                }
            },
            (i, _, Ident(s)) if s == "recv" => Ok((i, NumberExpr::Recv)),
            (i, _, Ident(s)) if !["send", "print", "debug", "invoke"].contains(&s.as_str()) => {
                Ok((i, NumberExpr::Constant(StringChunk::new(s.clone()))))
            },
            (_, t, _) => ErrorCat::IllegalExpr.with(t.region).into(),
        }
    }

    fn parse_string_expr(&self, i: usize) -> Result<(usize, StringExpr), Error> {
        // TODO: this is a bit scuffed because (a .. b) .. c is not allowed
        //  as it makes parsing it a pain. There exist solutions like type_expected arg.
        let (mut i, mut se) = self.parse_string_expr_part(i)?;
        while let Some((i2, _t, Concat_)) = self.maybe_consume(i) {
            i = i2;
            let (i2, se_inner) = self.parse_string_expr_part(i)?;
            i = i2;
            se = StringExpr::Concat(Box::new(se), Box::new(se_inner));
        }
        Ok((i, se))
    }
    fn parse_string_expr_part(&self, i: usize) -> Result<(usize, StringExpr), Error> {
        let (i2, ident) = self.must_consume(i)?;
        if let Str(value) = &ident.data {
            Ok((i2, StringExpr::String(StringChunk::new(value.clone()))))
        } else {
            let (i, ne) = self.parse_number_expr(i)?;
            Ok((i, StringExpr::Number(ne)))
        }
    }

    fn must_consume(&self, i: usize) -> Result<(usize, &Token), Error> {
        if let Some(got) = self.get(i) {
            return Ok((i + 1, got));
        }
        ErrorCat::UnexpectedEof
            .with(
                self.tokens
                    .last()
                    .map(|t| t.region)
                    .unwrap_or(Region::new(0, 0)),
            )
            .into()
    }
    fn must_consume_ex(&self, i: usize) -> Result<(usize, &Token, &TokenData), Error> {
        self.must_consume(i).map(|(i, t)| (i, t, &t.data))
    }

    fn expect_consume_f<F: FnOnce(&TokenData) -> bool>(
        &self,
        i: usize,
        f: F,
        e: ErrorCat,
    ) -> Result<(usize, &Token), Error> {
        if let Some(got) = self.get(i) {
            if f(&got.data) {
                return Ok((i + 1, &got));
            }
            return e.with(got.region).into();
        }
        ErrorCat::UnexpectedEof
            .with(
                self.tokens
                    .last()
                    .map(|t| t.region)
                    .unwrap_or(Region::new(0, 0)),
            )
            .into()
    }

    fn maybe_consume_f<F: FnOnce(&TokenData) -> bool>(
        &self,
        i: usize,
        f: F,
    ) -> Option<(usize, &Token, &TokenData)> {
        if let Some(got) = self.get(i) {
            if f(&got.data) {
                return Some((i + 1, got, &got.data));
            }
        }
        None
    }
    fn maybe_consume(&self, i: usize) -> Option<(usize, &Token, &TokenData)> {
        if let Some(got) = self.get(i) {
            return Some((i + 1, got, &got.data));
        }
        None
    }

    fn expect_consume(&self, i: usize, expect: TokenData, e: ErrorCat) -> Result<usize, Error> {
        Ok(self.expect_consume_f(i, |d| d == &expect, e)?.0)
    }
    fn expect_consume_t_ex(&self, i: usize, expect: TokenData) -> Result<(usize, &Token), Error> {
        self.expect_consume_f(i, |d| d == &expect, ErrorCat::ExpectedToken(expect.clone()))
    }
    fn expect_consume_t(&self, i: usize, expect: TokenData) -> Result<usize, Error> {
        self.expect_consume_t_ex(i, expect).map(|(i, _)| i)
    }

    fn get(&self, i: usize) -> Option<&Token> {
        self.tokens.get(i)
    }
    fn eof(&self, i: usize) -> bool {
        self.get(i).is_none()
    }
}

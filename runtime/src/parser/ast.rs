use std::collections::HashMap;
use std::ops::Index;

use super::common::*;
use super::lex::{Token, TokenData};
use crate::definitions::*;
use crate::parser::lex::TokenData::{Equals, Ident, LBrace, RBrace};

pub type Error = ErrorWithRegion<ErrorCat>;
pub enum ErrorCat {
    IAmError,
    ExpectedProc,
    ExpectedIdent,
    UnexpectedEof,
    ExpectedToken(TokenData),
    IllegalSmt
}
impl ErrorData for ErrorCat {}

struct AstGen {
    tokens: Vec<Token>, // f*** unicode
}

impl AstGen {
    pub fn new(tokens: Vec<Token>) -> Self {
        Self { tokens }
    }

    pub fn run(&self) -> Result<Program, Error> {
        let mut i = 0usize;
        let mut ps = Vec::new();
        while !self.eof(i) {
            let (i2, name, p) = self.parse_procedure(i)?;
            i = i2;
            ps.push((name, p));
        }
        Ok(Program::new(HashMap::from_iter(ps.into_iter())))
    }

    fn parse_procedure(&self, mut i: usize) -> Result<(usize, StringChunk, Procedure), Error> {
        let (i2, ident) = self.must_consume(i)?;
        if let Ident(name) = &ident.data {
            i = i2;
            let (i, block) = self.parse_block(i)?;
            // TODO!!!!!!!!!! lineno
            return Ok((i, StringChunk::new(name.clone()), Procedure::new(block)));
        }
        return ErrorCat::ExpectedProc.with(ident.region).into();
    }

    fn parse_block(&self, mut i: usize) -> Result<(usize, Statement), Error> {
        let mut i = self.expect_consume_t(i, LBrace)?;
        let mut smts = Vec::new();
        while self.get(i).map(|v| &v.data) == Some(&RBrace) {
            let (i2, smt) = self.parse_smt(i)?;
            i = i2;
            smts.push(smt);
        }
        i = self.expect_consume_t(i, RBrace)?;
        Ok((i, Statement::new(1000, StatementVariant::Compound(smts))))
    }

    fn parse_smt(&self, mut i: usize) -> Result<(usize, Statement), Error> {
        let (mut i, t) = self.must_consume(i)?;
        // F*** this data structure!!! Why does If not get Vec<Statement> as a block! ffs
        match &t.data {
            Ident(s) if s == "if" => {
                let (i, expr) = self.parse_number_expr(i)?;
                let (mut i, if_block) = self.parse_block(i)?;
                // ! else if?
                let (i, else_block) = if self.get(i).map(|v| &v.data) == Some(&Ident("else".to_string())) {
                    i += 1;
                    self.parse_block(i)?
                } else { (i, Statement::new(3000, StatementVariant::Compound(Vec::new()))) };
                // TODO: lineno!!!!!!!!!
                Ok((i, Statement::new(2000, StatementVariant::If(expr, Box::new(if_block), Box::new(else_block)))))
            },
            Ident(s) if s == "reg" => {
                let i = self.expect_consume_t(i, Equals)?;
                let (i, expr) = self.parse_number_expr(i)?;
                Ok((i, Statement::new(4000, StatementVariant::Store(expr))))
            },
            Ident(s) if s == "send" => {
                let (i, expr) = self.parse_string_expr(i)?;
                Ok((i, Statement::new(5000, StatementVariant::Send(expr))))
            },
            Ident(s)  if s == "invoke" => {
                let (i2, ident) = self.must_consume(i)?;
                if let Ident(name) = &ident.data {
                    i = i2;
                    Ok((i, Statement::new(6000, StatementVariant::Invoke(StringChunk::new(name.clone())))))
                } else {
                    ErrorCat::ExpectedIdent.with(ident.region).into()
                }
            },
            _ => ErrorCat::IllegalSmt.with(t.region).into()
        }
    }

    fn parse_number_expr(&self, mut i: usize) -> Result<(usize, NumberExpr), Error> {
        todo!()
    }
    fn parse_string_expr(&self, mut i: usize) -> Result<(usize, StringExpr), Error> {
        todo!()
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

    fn expect_consume(&self, i: usize, expect: TokenData, e: ErrorCat) -> Result<usize, Error> {
        Ok(self.expect_consume_f(i, |d| d == &expect, e)?.0)
    }
    fn expect_consume_t(&self, i: usize, expect: TokenData) -> Result<usize, Error> {
        Ok(self.expect_consume_f(i, |d| d == &expect, ErrorCat::ExpectedToken(expect.clone()))?.0)
    }

    fn get(&self, i: usize) -> Option<&Token> {
        self.tokens.get(i)
    }
    fn eof(&self, i: usize) -> bool {
        self.get(i).is_none()
    }
}

// impl<'a> Index<usize> for AstGen {
//     type Output = Option<&'a Token>;

//     fn index(&self, index: usize) -> &Self::Output {
//         self.tokens.get(index)
//     }
// }

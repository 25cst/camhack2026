use crate::parser::common::Region;

pub type Error = lex_impl::Error;
pub type ErrorCat = lex_impl::ErrorCat;

#[derive(Debug, Clone, PartialEq)]
pub struct Token {
    pub region: Region,
    pub lineno: usize,
    pub data: TokenData,
}
#[derive(Debug, Clone, PartialEq)]
pub enum TokenData {
    Number(i64),
    Str(String),
    Ident(String), // including keywords such as `if`
    // NOT Newline,
    LPar,
    RPar,
    LBrace,
    RBrace,
    Assign,
    // operators
    Plus,
    Minus,
    Times,
    Divide,
    Modulo,
    Bitand,
    Bitxor,
    Bitor,
    ShiftLeft,
    ShiftRight,
    SignedShiftRight,
    Bitnot,
    Not,
    Concat_,
    // comparisons
    Eq,
    Neq,
    Lt,
    Gt,
    Le,
    Ge,
}
impl TokenData {
    fn from_impl(d: lex_impl::TokenData) -> Option<Self> {
        d.into()
    }
}
impl From<lex_impl::TokenData> for Option<TokenData> {
    fn from(value: lex_impl::TokenData) -> Self {
        use lex_impl::TokenData as ITokenData;
        // ugh, yuck!
        match value {
            ITokenData::Number(n) => Some(TokenData::Number(n)),
            ITokenData::Str(s) => Some(TokenData::Str(s)),
            ITokenData::Ident(s) => Some(TokenData::Ident(s)),
            ITokenData::Newline => None, // !!! Remove from output !!!
            ITokenData::LPar => Some(TokenData::LPar),
            ITokenData::RPar => Some(TokenData::RPar),
            ITokenData::LBrace => Some(TokenData::LBrace),
            ITokenData::RBrace => Some(TokenData::RBrace),
            ITokenData::Assign => Some(TokenData::Assign),
            // operators
            ITokenData::Plus => Some(TokenData::Plus),
            ITokenData::Minus => Some(TokenData::Minus),
            ITokenData::Times => Some(TokenData::Times),
            ITokenData::Divide => Some(TokenData::Divide),
            ITokenData::Modulo => Some(TokenData::Modulo),
            ITokenData::Bitand => Some(TokenData::Bitand),
            ITokenData::Bitxor => Some(TokenData::Bitxor),
            ITokenData::Bitor => Some(TokenData::Bitor),
            ITokenData::ShiftLeft => Some(TokenData::ShiftLeft),
            ITokenData::ShiftRight => Some(TokenData::ShiftRight),
            ITokenData::SignedShiftRight => Some(TokenData::SignedShiftRight),
            ITokenData::Bitnot => Some(TokenData::Bitnot),
            ITokenData::Not => Some(TokenData::Not),
            ITokenData::Concat_ => Some(TokenData::Concat_),
            // comparisons
            ITokenData::Eq => Some(TokenData::Eq),
            ITokenData::Neq => Some(TokenData::Neq),
            ITokenData::Lt => Some(TokenData::Lt),
            ITokenData::Gt => Some(TokenData::Gt),
            ITokenData::Le => Some(TokenData::Le),
            ITokenData::Ge => Some(TokenData::Ge),
        }
    }
}

pub fn lex(s: &String) -> Result<Vec<Token>, Error> {
    let tokens = lex_impl::Lexer::new(s).lex()?;
    let mut linenos = Vec::new();
    for tok in &tokens {
        let prev_lineno = *linenos.last().unwrap_or(&0usize);
        let curr_lno = prev_lineno + (tok.data == lex_impl::TokenData::Newline) as usize;
        linenos.push(curr_lno);
    }
    Result::Ok(
        tokens
            .into_iter()
            .zip(linenos)
            .filter_map(|(itok, lno)| {
                Some(Token {
                    region: itok.region,
                    lineno: lno,
                    data: TokenData::from_impl(itok.data)?,
                })
            })
            .collect(),
    )
}

mod lex_impl {
    use crate::parser::common::{ErrorData, ErrorWithRegion, Region};
    use std::{collections::HashMap, ops::Index};

    pub struct Token {
        pub region: Region,
        pub data: TokenData,
    }

    #[derive(Debug, Clone, PartialEq)]
    pub enum TokenData {
        Number(i64),
        Str(String),
        Ident(String), // including keywords such as `if`
        Newline,
        LPar,
        RPar,
        LBrace,
        RBrace,
        Assign,
        // operators
        Plus,
        Minus,
        Times,
        Divide,
        Modulo,
        Bitand,
        Bitxor,
        Bitor,
        ShiftLeft,
        ShiftRight,
        SignedShiftRight,
        Bitnot,
        Not,
        Concat_,
        // comparisons
        Eq,
        Neq,
        Lt,
        Gt,
        Le,
        Ge,
    }
    impl TokenData {
        pub fn with(self, region: Region) -> Token {
            Token { region, data: self }
        }
    }

    pub type Error = ErrorWithRegion<ErrorCat>;

    #[derive(Debug, Clone)]
    pub enum ErrorCat {
        InvalidToken,
        NonTermString,
        InvalidInt,
    }
    impl ErrorData for ErrorCat {}

    fn is_xid_start(c: char) -> bool {
        c.is_alphabetic() || c == '_'
    }
    fn is_xid_continue(c: char) -> bool {
        c.is_alphanumeric() || c == '_'
    }

    pub struct Lexer {
        chars: Vec<char>, // f*** unicode
        tokens: Vec<Token>,
    }
    impl Lexer {
        pub fn new(s: &String) -> Self {
            Self {
                chars: s.chars().collect(),
                tokens: Vec::new(),
            }
        }

        pub fn lex(mut self /* I eat your Lexer */) -> Result<Vec<Token>, Error> {
            let mut i = 0usize;
            while !self.eof(i) {
                // TODO: bug inf-loop detection
                let c = self[i];
                // TODO: proper automatic maximal munch for operators?
                if let Some(i_new) = self.t_triple_char_token(i) {
                    i = i_new;
                } else if let Some(i_new) = self.t_double_char_token(i) {
                    i = i_new;
                } else if let Some(i_new) = self.t_single_char_token(i) {
                    i = i_new;
                } else if c == '#' {
                    i = self.t_skip_line_comment(i);
                } else if c.is_whitespace() {
                    i += 1;
                } else if c == '"' {
                    // Strings only with "". Sue me.
                    i = self.t_string(i)?;
                } else if ('0'..='9').contains(&c) {
                    i = self.t_number(i)?;
                } else if is_xid_start(c) {
                    i = self.t_indent(i)?;
                } else {
                    return ErrorCat::InvalidToken.with(Region::new(i, i + 1)).into();
                }
            }
            return Result::Ok(self.tokens);
        }

        // ! NOTE: Horrendously ugly duplication. REFACTOR: general maximal munch
        pub fn t_triple_char_token(&mut self, i: usize) -> Option<usize> {
            let tc_map = HashMap::from(
                [
                    (">>>", TokenData::SignedShiftRight),
                ]
                .map(|(a, b)| (a.chars().collect::<Box<[char]>>(), b)),
            );
            tc_map
                .get([self[i], self[i + 1], self[i + 2]].as_slice())
                .cloned()
                .map(|v| self.add_token(v.with(Region::new(i, i + 3))))
        }

        pub fn t_double_char_token(&mut self, i: usize) -> Option<usize> {
            let tc_map = HashMap::from(
                [
                    ("==", TokenData::Eq),
                    ("!=", TokenData::Neq),
                    (">=", TokenData::Ge),
                    ("<=", TokenData::Le),
                    ("<<", TokenData::ShiftLeft),
                    (">>", TokenData::ShiftRight),
                    ("..", TokenData::Concat_),
                ]
                .map(|(a, b)| (a.chars().collect::<Box<[char]>>(), b)),
            );
            tc_map
                .get([self[i], self[i + 1]].as_slice())
                .cloned()
                .map(|v| self.add_token(v.with(Region::new(i, i + 2))))
        }

        pub fn t_single_char_token(&mut self, i: usize) -> Option<usize> {
            let tc_map = HashMap::from([
                ('(', TokenData::LPar),
                (')', TokenData::RPar),
                ('{', TokenData::LBrace),
                ('}', TokenData::RBrace),
                ('\n', TokenData::Newline),
                ('+', TokenData::Plus),
                ('-', TokenData::Minus),
                ('*', TokenData::Times),
                ('/', TokenData::Divide),
                ('%', TokenData::Modulo),
                ('&', TokenData::Bitand),
                ('^', TokenData::Bitxor),
                ('|', TokenData::Bitor),
                ('~', TokenData::Bitnot),
                ('!', TokenData::Not),
                ('=', TokenData::Assign),
                ('<', TokenData::Lt),
                ('>', TokenData::Gt),
            ]);
            tc_map
                .get(&self[i])
                .cloned()
                .map(|v| self.add_token(v.with(Region::new(i, i + 1))))
        }

        pub fn t_string(&mut self, mut i: usize) -> Result<usize, Error> {
            let start = i;
            let mut v_chars = Vec::<char>::new();
            i += 1; // quote
            loop {
                if self.eof(i) || self[i] == '\n' {
                    return ErrorCat::NonTermString.with(Region::new(start, i)).into();
                } else if self[i] == '\\' {
                    // TODO: proper escapes?
                    let escaped = self[i + 1];
                    if escaped == '\n' {
                        return ErrorCat::NonTermString
                            .with(Region::new(start, i + 1))
                            .into();
                    }
                    v_chars.push(escaped);
                    i += 2; // and escaped char
                } else if self[i] == '"' {
                    return Result::Ok(
                        self.add_token(
                            TokenData::Str(v_chars.into_iter().collect())
                                .with(Region::new(start, i + 1)),
                        ),
                    );
                } else {
                    v_chars.push(self[i]);
                    i += 1;
                }
            }
        }

        pub fn t_number(&mut self, mut i: usize) -> Result<usize, Error> {
            let start = i;

            let (base, digits_start) = if [self[i], self[i + 1].to_ascii_lowercase()] == ['0', 'x'] {
                i += 2;
                let digits_start = i;
                while ('0'..='9').contains(&self[i])
                    || ('a'..='f').contains(&self[i].to_ascii_lowercase())
                {
                    i += 1;
                }
                (16, digits_start)
            } else if [self[i], self[i + 1].to_ascii_lowercase()] == ['0', 'b'] {
                i += 2;
                let digits_start = i;
                // Note: we still consume 2-9 too for more comprehensible error for 0b102
                while ('0'..='9').contains(&self[i]) {
                    i += 1;
                }
                (2, digits_start)
            } else {
                while ('0'..='9').contains(&self[i]) {
                    i += 1;
                }
                (10, start)
            };

            let region = Region::new(start, i);
            let digits_region = Region::new(digits_start, i);
            // we parse to u64 then convert so that 0xFF...FF gives -1 correctly
            let value_bits = u64::from_str_radix(&self.eval_region(&digits_region), base)
                .map_err(|_| ErrorCat::InvalidInt.with(region))?;
            Ok(self.add_token(TokenData::Number(value_bits as i64).with(region)))
        }

        pub fn t_indent(&mut self, mut i: usize) -> Result<usize, Error> {
            /* Arch. bad but who cares. Maybe option<result<>>? */
            let start = i;
            i += 1;
            while is_xid_continue(self[i]) {
                i += 1;
            }
            let region = Region::new(start, i);
            Result::Ok(self.add_token(TokenData::Ident(self.eval_region(&region)).with(region)))
        }

        pub fn t_skip_line_comment(&mut self, mut i: usize) -> usize {
            i += 1; // for the '#'
            while !['\0', '\n'].contains(&self[i]) {
                i += 1; // !!! IMPORTANT: we stop just before the \n (returning i pointing to \n)
            }
            i
        }

        fn eof(&self, i: usize) -> bool {
            i >= self.chars.len()
        }

        fn add_token(&mut self, t: Token) -> usize {
            let ret = t.region.end;
            self.tokens.push(t);
            ret
        }

        fn eval_region(&self, r: &Region) -> String {
            r.eval_vch(&self.chars)
        }
    }

    impl Index<usize> for Lexer {
        type Output = char;

        fn index(&self, index: usize) -> &Self::Output {
            self.chars.get(index).unwrap_or(&'\0')
        }
    }
}

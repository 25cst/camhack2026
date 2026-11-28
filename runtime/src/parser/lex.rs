use crate::parser::common::Region;

pub type Error = lex_impl::Error;

pub struct Token {
    pub region: Region,
    pub lineno: usize,
    pub data: TokenData,
}
#[derive(Debug, Clone)]
pub enum TokenData {
    Number(u64),
    Str(String),
    Ident(String), // including keywords such as `if`
    LPar,
    RPar,
    LBrace,
    RBrace,
    Plus,
    Minus,
    Times,
    Divide,
}
impl TokenData {
    fn from_impl(d: lex_impl::TokenData) -> Option<Self> {
        d.into()
    }
}
impl From<lex_impl::TokenData> for Option<TokenData> {
    fn from(value: lex_impl::TokenData) -> Self {
        use lex_impl::TokenData as ITokenData;
        match value {
            ITokenData::Number(n) => Some(TokenData::Number(n)),
            ITokenData::Str(s) => Some(TokenData::Str(s)),
            ITokenData::Ident(s) => Some(TokenData::Ident(s)),
            ITokenData::Newline => None, // !!!
            ITokenData::LPar => Some(TokenData::LPar),
            ITokenData::RPar => Some(TokenData::RPar),
            ITokenData::LBrace => Some(TokenData::LBrace),
            ITokenData::RBrace => Some(TokenData::RBrace),
            ITokenData::Plus => Some(TokenData::Plus),
            ITokenData::Minus => Some(TokenData::Minus),
            ITokenData::Times => Some(TokenData::Times),
            ITokenData::Divide => Some(TokenData::Divide),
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
    use crate::parser::common::Region;
    use std::{collections::HashMap, ops::Index};

    pub struct Token {
        pub region: Region,
        pub data: TokenData,
    }

    #[derive(Debug, Clone, PartialEq)]
    pub enum TokenData {
        Number(u64),
        Str(String),
        Ident(String), // including keywords such as `if`
        Newline,
        LPar,
        RPar,
        LBrace,
        RBrace,
        Plus,
        Minus,
        Times,
        Divide,
    }
    impl TokenData {
        pub fn with(self, region: Region) -> Token {
            Token { region, data: self }
        }
    }

    pub struct Error {
        region: Region,
        cat: ErrorCat,
    }
    impl Error {
        pub fn new(region: Region, cat: ErrorCat) -> Self {
            Self { region, cat }
        }
    }
    impl<T> Into<Result<T, Error>> for Error {
        fn into(self) -> Result<T, Error> {
            Result::Err(self)
        }
    }

    pub enum ErrorCat {
        IAmError,
        NonTermString,
        InvalidInt,
    }
    impl ErrorCat {
        pub fn with(self, region: Region) -> Error {
            Error::new(region, self)
        }
    }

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
                // TODO: some sort of maximal munch for operators?
                if let Some(i_new) = self.t_single_char_token(i) {
                    i = i_new;
                } else if c == '#' {
                    i = self.t_skip_line_comment(i);
                } else if c.is_whitespace() {
                    continue;
                } else if c == '"' {
                    // Strings only with "". Sue me.
                    i = self.t_string(i)?;
                } else if ('0'..='9').contains(&c) {
                    i = self.t_number(i)?;
                } else if is_xid_start(c) {
                    i = self.t_indent(i)?;
                }
            }
            return Result::Ok(self.tokens);
        }

        pub fn t_single_char_token(&mut self, mut i: usize) -> Option<usize> {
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
                    v_chars.push(self[i + 1]);
                    i += 2; // and escaped char
                } else if self[i] == '"' {
                    return Result::Ok(
                        self.add_token(
                            TokenData::Str(v_chars.into_iter().collect())
                                .with(Region::new(start, i + 1)),
                        ),
                    );
                } else {
                    i += 1;
                    v_chars.push(self[i]);
                }
            }
        }

        pub fn t_number(&mut self, mut i: usize) -> Result<usize, Error> {
            let start = i;
            while ('0'..='9').contains(&self[i]) {
                i += 1;
            }
            let region = Region::new(start, i);
            Result::Ok(
                self.add_token(
                    TokenData::Number(
                        region
                            .eval_vch(&self.chars)
                            .parse()
                            .map_err(|_| ErrorCat::InvalidInt.with(region))?,
                    )
                    .with(region),
                ),
            )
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

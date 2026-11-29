use crate::definitions::Program;

mod ast;
mod common;
mod lex;

pub use common::{Flags, Region};

#[derive(Debug, Clone)]
pub enum ErrorCat {
    LexerError(lex::ErrorCat),
    AstError(ast::ErrorCat),
}
impl common::ErrorData for ErrorCat {}

pub type Error = common::ErrorWithRegion<ErrorCat>;
impl From<lex::Error> for Error {
    fn from(value: lex::Error) -> Self {
        value.map(ErrorCat::LexerError)
    }
}
impl From<ast::Error> for Error {
    fn from(value: ast::Error) -> Self {
        value.map(ErrorCat::AstError)
    }
}

pub fn parse(s: &String) -> Result<Program, Error> {
    Ok(ast::tokens_to_ast(lex::lex(&s)?, Flags::new())?)
}

pub fn parse_with_flags(s: &String, flags: Flags) -> Result<Program, Error> {
    Ok(ast::tokens_to_ast(lex::lex(&s)?, flags)?)
}


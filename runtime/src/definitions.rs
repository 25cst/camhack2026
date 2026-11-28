use std::collections::HashMap;

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Statement {
    line: u64,
    variant: StatementVariant,
}

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum StatementVariant {
    Compound(Vec<Statement>),
    If(NumberExpr, Box<Statement>, Box<Statement>),
    Store(NumberExpr),
    Send(StringExpr),
    Invoke(StringChunk),
}

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum NumberExpr {
    Literal(NumberChunk),
    Reg,
    Recv,
    BitwiseAnd(Box<NumberExpr>, Box<NumberExpr>),
    BitwiseOr(Box<NumberExpr>, Box<NumberExpr>),
    BitwiseXor(Box<NumberExpr>, Box<NumberExpr>),
    Eq(Box<NumberExpr>, Box<NumberExpr>),
    Gt(Box<NumberExpr>, Box<NumberExpr>),
    Lt(Box<NumberExpr>, Box<NumberExpr>),
    Geq(Box<NumberExpr>, Box<NumberExpr>),
    Leq(Box<NumberExpr>, Box<NumberExpr>),
    Add(Box<NumberExpr>, Box<NumberExpr>),
    Sub(Box<NumberExpr>, Box<NumberExpr>),
    Mul(Box<NumberExpr>, Box<NumberExpr>),
    Div(Box<NumberExpr>, Box<NumberExpr>),
}

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash, Default)]
pub struct StringExpr(Vec<StringExprChunk>);

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Default)]
pub struct NumberChunk(i64);

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash, Default)]
pub struct StringChunk(String);

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum StringExprChunk {
    Reg,
    Recv,
    Number(NumberChunk),
    String(StringChunk),
    Concat(Box<StringExprChunk>, Box<StringExprChunk>),
}

#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Program {
    procedures: HashMap<StringChunk, Procedure>,
}

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Procedure(Statement);

impl Statement {
    pub fn new(line: u64, variant: StatementVariant) -> Self {
        Self { line, variant }
    }

    pub fn line(&self) -> u64 {
        self.line
    }

    pub fn variant(&self) -> &StatementVariant {
        &self.variant
    }
}

impl StringExpr {
    pub fn new(chunks: Vec<StringExprChunk>) -> Self {
        Self(chunks)
    }

    pub fn chunks(&self) -> &[StringExprChunk] {
        &self.0
    }
}

impl NumberChunk {
    pub fn new(value: i64) -> Self {
        Self(value)
    }

    pub fn value(&self) -> i64 {
        self.0
    }
}

impl StringChunk {
    pub fn new(value: String) -> Self {
        Self(value)
    }

    pub fn value(&self) -> &str {
        &self.0
    }
}

impl Program {
    pub fn new(procedures: HashMap<StringChunk, Procedure>) -> Self {
        Self { procedures }
    }

    pub fn procedures(&self) -> &HashMap<StringChunk, Procedure> {
        &self.procedures
    }

    pub fn procedure(&self, name: &StringChunk) -> Option<&Procedure> {
        self.procedures.get(name)
    }
}

impl Procedure {
    pub fn new(statement: Statement) -> Self {
        Self(statement)
    }

    pub fn statement(&self) -> &Statement {
        &self.0
    }
}

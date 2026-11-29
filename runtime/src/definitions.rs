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
    Print(StringExpr),
    Debug(StringExpr),
    Invoke(StringChunk),
}

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum NumberExpr {
    Literal(NumberChunk),
    Constant(StringChunk),
    Reg,
    Recv,
    BitwiseAnd(Box<NumberExpr>, Box<NumberExpr>),
    BitwiseOr(Box<NumberExpr>, Box<NumberExpr>),
    BitwiseXor(Box<NumberExpr>, Box<NumberExpr>),
    ShiftLeft(Box<NumberExpr>, Box<NumberExpr>),
    ShiftRight(Box<NumberExpr>, Box<NumberExpr>),
    SignedShiftRight(Box<NumberExpr>, Box<NumberExpr>),
    BitwiseNot(Box<NumberExpr>),
    LogicalNot(Box<NumberExpr>),
    Eq(Box<NumberExpr>, Box<NumberExpr>),
    Neq(Box<NumberExpr>, Box<NumberExpr>),
    Gt(Box<NumberExpr>, Box<NumberExpr>),
    Lt(Box<NumberExpr>, Box<NumberExpr>),
    Geq(Box<NumberExpr>, Box<NumberExpr>),
    Leq(Box<NumberExpr>, Box<NumberExpr>),
    Add(Box<NumberExpr>, Box<NumberExpr>),
    Sub(Box<NumberExpr>, Box<NumberExpr>),
    Mul(Box<NumberExpr>, Box<NumberExpr>),
    Div(Box<NumberExpr>, Box<NumberExpr>),
    Mod(Box<NumberExpr>, Box<NumberExpr>),
}

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum StringExpr {
    Number(NumberExpr),
    String(StringChunk),
    Concat(Box<StringExpr>, Box<StringExpr>),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Default)]
pub struct NumberChunk(i64);

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash, Default)]
pub struct StringChunk(String);

#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Program {
    procedures: HashMap<StringChunk, Procedure>,
    /// name -> (line it is defined on, value)
    pub(crate) constants: HashMap<StringChunk, (u64, StringExpr)>  // it's pub, fight me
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
    pub fn new(procedures: HashMap<StringChunk, Procedure>, constants: HashMap<StringChunk, (u64, StringExpr)>) -> Self {
        Self { procedures, constants }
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

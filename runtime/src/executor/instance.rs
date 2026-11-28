use std::{
    num::ParseIntError,
    sync::{
        Arc,
        atomic::{AtomicU64, Ordering},
    },
};

use async_recursion::async_recursion;
use tokio::sync::mpsc;

use crate::definitions::*;

#[derive(Debug, Clone)]
pub enum ExecutorError {
    InvalidProgramCounter(ProgramCounter),
    Reqwest(Arc<reqwest::Error>),
    ParseInt(ParseIntError),
    MpscChannelClosed,
}

#[derive(Debug)]
pub struct ProgramState {
    /// program counters, one for each procedure call
    /// the top one is the currently executing function
    /// the other ones are the return addresses
    program_counters: Vec<ProgramCounter>,
    /// the only register the executor holds
    register: NumberChunk,
    /// number of sent messages not yet recieved
    unreceived_messages: Arc<AtomicU64>,

    /// all the incoming messages comes through here
    msg_recv: mpsc::Receiver<Result<NumberChunk, ExecutorError>>,
    /// sender to send to msg_recv
    msg_send: mpsc::Sender<Result<NumberChunk, ExecutorError>>,
}

#[derive(Debug)]
pub struct ExecutorInstance {
    /// program that is currently running
    program: Program,
    /// state of the program
    state: ProgramState,
}

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ProgramCounter {
    procedure: StringChunk,
    instr_positions: Vec<usize>,
}

impl ProgramState {
    pub fn pc_inc(&mut self, program: &Program) -> Result<(), ExecutorError> {
        if self.program_counters.is_empty() {
            return Ok(());
        }

        let mut last = self.program_counters.last_mut().unwrap();
        if let Some(last) = last.instr_positions.last_mut() {
            *last += 1;
        }

        while let StatementVariant::Compound(_) = program
            .get_instr(last)
            .ok_or(ExecutorError::InvalidProgramCounter(last.clone()))?
            .variant()
        {
            last.instr_positions.push(0);
            if program.get_instr(last) == None {
                break;
            }
        }

        while program.get_instr(&last) == None {
            last.instr_positions.pop();
            if last.instr_positions.is_empty() {
                self.program_counters.pop();

                let Some(new_last) = self.program_counters.last_mut() else {
                    // program exits
                    return Ok(());
                };

                last = new_last;
            }
        }

        Ok(())
    }

    pub async fn execute(&mut self, program: &Program) -> Result<(), ExecutorError> {
        while self.unreceived_messages.load(Ordering::Relaxed) != 0 {
            while let Some(pc) = self.program_counters.last() {
                let statement = program
                    .get_instr(pc)
                    .ok_or(ExecutorError::InvalidProgramCounter(pc.clone()))?;

                self.execute_one(statement).await?;
            }
        }

        Ok(())
    }

    #[async_recursion]
    pub async fn execute_one(&mut self, statement: &Statement) -> Result<(), ExecutorError> {
        match statement.variant() {
            StatementVariant::Compound(substatements) => {
                for substatement in substatements {
                    self.execute_one(substatement).await?;
                }
            }
            StatementVariant::If(expr, yes, no) => {
                if expr.evaluate(self).await? == NumberChunk::new(0) {
                    self.execute_one(yes).await?;
                } else {
                    self.execute_one(no).await?;
                }
            }
            StatementVariant::Store(expr) => {
                self.register = expr.evaluate(self).await?;
            }
            StatementVariant::Send(str_expr) => {
                let s = str_expr.evaluate(self).await?;
                self.unreceived_messages.fetch_add(1, Ordering::Relaxed);
                let unreceived_messages = self.unreceived_messages.clone();
                let msg_send = self.msg_send.clone();
                tokio::spawn(async move {
                    let _ = match reqwest::get(s.value()).await {
                        Ok(ok) => match ok.text().await {
                            Ok(text) => match text.parse::<i64>() {
                                Ok(n) => msg_send.send(Ok(NumberChunk::new(n))),
                                Err(e) => msg_send.send(Err(ExecutorError::ParseInt(e))),
                            },
                            Err(e) => msg_send.send(Err(ExecutorError::Reqwest(Arc::new(e)))),
                        },
                        Err(e) => msg_send.send(Err(ExecutorError::Reqwest(Arc::new(e)))),
                    };

                    unreceived_messages.fetch_sub(1, Ordering::Relaxed);
                });
            }
            StatementVariant::Invoke(method) => {
                self.program_counters.push(ProgramCounter {
                    procedure: method.clone(),
                    instr_positions: vec![],
                });
            }
        }

        Ok(())
    }
}

impl Program {
    pub fn get_instr(&self, pc: &ProgramCounter) -> Option<&Statement> {
        self.get_from_compound(
            &pc.instr_positions,
            self.procedure(&pc.procedure)?.statement(),
        )
    }

    fn get_from_compound<'a>(
        &'a self,
        points: &[usize],
        statement: &'a Statement,
    ) -> Option<&'a Statement> {
        if points.is_empty() {
            return Some(statement);
        }

        let StatementVariant::Compound(substatements) = statement.variant() else {
            return None;
        };

        self.get_from_compound(&points[1..], substatements.get(points[0])?)
    }
}

impl StringExpr {
    #[async_recursion]
    pub async fn evaluate(
        &self,
        program_state: &mut ProgramState,
    ) -> Result<StringChunk, ExecutorError> {
        Ok(StringChunk::new(match self {
            Self::Reg => program_state.register.value().to_string(),
            Self::Recv => program_state
                .msg_recv
                .recv()
                .await
                .ok_or(ExecutorError::MpscChannelClosed)??
                .value()
                .to_string(),
            Self::Number(n) => n.value().to_string(),
            Self::String(s) => return Ok(s.clone()),
            Self::Concat(a, b) => {
                let a = a.evaluate(program_state).await?;
                let b = b.evaluate(program_state).await?;
                format!("{}{}", a.value(), b.value())
            }
        }))
    }
}

impl NumberExpr {
    #[async_recursion]
    pub async fn evaluate(
        &self,
        program_state: &mut ProgramState,
    ) -> Result<NumberChunk, ExecutorError> {
        Ok(match self {
            Self::Literal(n) => n.clone(),
            Self::Reg => program_state.register,
            Self::Recv => program_state
                .msg_recv
                .recv()
                .await
                .ok_or(ExecutorError::MpscChannelClosed)??,
            Self::BitwiseAnd(a, b)
            | Self::BitwiseOr(a, b)
            | Self::BitwiseXor(a, b)
            | Self::Eq(a, b)
            | Self::Gt(a, b)
            | Self::Lt(a, b)
            | Self::Geq(a, b)
            | Self::Leq(a, b)
            | Self::Add(a, b)
            | Self::Sub(a, b)
            | Self::Mul(a, b)
            | Self::Div(a, b) => {
                // evaluate left to right, since Recv has side effects
                let a = a.evaluate(program_state).await?.value();
                let b = b.evaluate(program_state).await?.value();

                NumberChunk::new(match self {
                    Self::BitwiseAnd(..) => a & b,
                    Self::BitwiseOr(..) => a | b,
                    Self::BitwiseXor(..) => a ^ b,
                    Self::Eq(..) => (a == b) as i64,
                    Self::Gt(..) => (a > b) as i64,
                    Self::Lt(..) => (a < b) as i64,
                    Self::Geq(..) => (a >= b) as i64,
                    Self::Leq(..) => (a <= b) as i64,
                    Self::Add(..) => a.wrapping_add(b),
                    Self::Sub(..) => a.wrapping_sub(b),
                    Self::Mul(..) => a.wrapping_mul(b),
                    Self::Div(..) => a.checked_div(b).unwrap_or(0),
                    _ => unreachable!(),
                })
            }
        })
    }
}

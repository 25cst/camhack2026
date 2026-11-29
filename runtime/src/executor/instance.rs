use std::{
    collections::HashMap,
    num::ParseIntError,
    sync::{
        Arc,
        atomic::{AtomicI64, Ordering},
    },
    time::Duration,
};

use async_recursion::async_recursion;
use tokio::sync::{Mutex, mpsc};

use crate::{definitions::*, executor::Debugger};

#[derive(Debug, Clone)]
pub enum ExecutorError {
    Reqwest(Arc<reqwest::Error>),
    ParseInt(ParseIntError),
    ProcedureNotFound(StringChunk),
    MpscChannelClosed,
    DebuggerBroadcastLagged,
    ConstantNotFound(StringChunk),
    /// a string constant used where a number is expected
    ConstantNotNumber(StringChunk),
    /// a constant defined in terms of itself
    CyclicConstant(StringChunk),
    /// constants are evaluated before the program starts, so they cannot use reg or recv
    RegInConstant,
    RecvInConstant,
    /// the error happened on this line (0-based)
    AtLine(u64, Box<ExecutorError>),
}

impl ExecutorError {
    /// tag the error with the line it happened on, unless it already has one
    pub fn at(self, line: u64) -> Self {
        match self {
            Self::AtLine(..) => self,
            e => Self::AtLine(line, Box::new(e)),
        }
    }
}

/// what a constant evaluated to
#[derive(Debug, Clone)]
pub enum ConstantValue {
    Number(NumberChunk),
    String(StringChunk),
}

#[derive(Debug)]
enum ConstantSlot {
    /// (line it is defined on, definition)
    Unevaluated(u64, StringExpr),
    Evaluating,
    Evaluated(ConstantValue),
}

#[derive(Debug)]
pub struct PeekableRecv<T> {
    rx: mpsc::UnboundedReceiver<T>,
    slot: Option<T>,
}

impl<T> PeekableRecv<T> {
    pub fn new(rx: mpsc::UnboundedReceiver<T>) -> Self {
        Self { rx, slot: None }
    }

    /// returns whether it is nonempty, otherwise the channel has closed
    pub async fn wait_nonempty(&mut self) -> bool {
        if self.slot.is_some() {
            return true;
        }

        self.slot = self.rx.recv().await;
        self.slot.is_some()
    }

    pub async fn recv(&mut self) -> Option<T> {
        self.wait_nonempty().await;
        self.slot.take()
    }

    pub fn peek(&self) -> Option<&T> {
        self.slot.as_ref()
    }
}

/// an incoming message, or `None` for a reply of "empty", which counts as
/// received but never reaches `on_message` or `recv`
type Message = Option<Result<NumberChunk, ExecutorError>>;

#[derive(Debug)]
pub struct ProgramState {
    /// whether on_start has never been ran
    is_fresh: bool,
    /// the only register the executor holds
    register: NumberChunk,
    /// number of sent messages not yet recieved
    unreceived_messages: Arc<AtomicI64>,
    /// the program's constants, all evaluated before on_start
    constants: HashMap<StringChunk, ConstantSlot>,
    /// whether the constants are being evaluated, when reg and recv are not allowed
    evaluating_constants: bool,

    /// all the incoming messages comes through here
    msg_recv: PeekableRecv<Message>,
    /// sender to send to msg_recv
    msg_send: mpsc::UnboundedSender<Message>,

    /// reusable reqwest client
    reqwest: reqwest::Client,

    /// debug state
    debugger: Arc<Mutex<Debugger>>,
}

impl ProgramState {
    #[allow(clippy::new_without_default)]
    pub fn new() -> Self {
        let (tx, rx) = mpsc::unbounded_channel();
        Self {
            is_fresh: true,
            register: NumberChunk::new(0),
            unreceived_messages: Arc::new(AtomicI64::new(0)),
            constants: HashMap::new(),
            evaluating_constants: false,
            msg_recv: PeekableRecv::new(rx),
            msg_send: tx,
            reqwest: reqwest::Client::new(),
            debugger: Arc::new(Mutex::new(Debugger::new())),
        }
    }
}

#[derive(Debug)]
pub struct ExecutorInstance {
    /// program that is currently running
    program: Program,
    /// state of the program
    state: ProgramState,
}

impl ExecutorInstance {
    pub fn new(program: Program) -> Self {
        Self {
            program,
            state: ProgramState::new(),
        }
    }

    pub async fn execute(&mut self) -> Result<(), ExecutorError> {
        self.state.execute(&self.program).await
    }

    pub fn get_debugger(&self) -> Arc<Mutex<Debugger>> {
        self.state.debugger.clone()
    }

    pub fn get_sender(&self) -> MessageSender {
        self.state.get_sender()
    }

    /// like `new`, but `send` goes through `client`
    pub fn with_client(program: Program, client: reqwest::Client) -> Self {
        let mut instance = Self::new(program);
        instance.state.reqwest = client;
        instance
    }
}

#[derive(Debug, Clone)]
pub struct MessageSender {
    unreceived_messages: Arc<AtomicI64>,
    sender: mpsc::UnboundedSender<Message>,
}

impl MessageSender {
    pub async fn send(
        &self,
        msg: Result<NumberChunk, ExecutorError>,
    ) -> Result<(), mpsc::error::SendError<Message>> {
        self.unreceived_messages.fetch_add(1, Ordering::Relaxed);
        self.sender.send(Some(msg))?;
        Ok(())
    }

    /// count a message as on its way without sending one, which keeps
    /// `on_message` waiting until `release`
    pub fn hold(&self) {
        self.unreceived_messages.fetch_add(1, Ordering::Relaxed);
    }

    /// end a `hold`
    pub fn release(&self) -> Result<(), mpsc::error::SendError<Message>> {
        self.sender.send(None)
    }

    /// messages sent or held, not yet received
    pub fn pending(&self) -> i64 {
        self.unreceived_messages.load(Ordering::Relaxed)
    }
}

impl ProgramState {
    pub async fn recv(&mut self) -> Option<Result<NumberChunk, ExecutorError>> {
        loop {
            match self.take().await {
                Some(None) => continue, // "empty" reply
                Some(Some(msg)) => return Some(msg),
                None => return None,
            }
        }
    }

    async fn take(&mut self) -> Option<Message> {
        let msg = self.msg_recv.recv().await;
        if msg.is_some() {
            self.unreceived_messages.fetch_sub(1, Ordering::Relaxed);
        }
        msg
    }

    pub fn get_sender(&self) -> MessageSender {
        MessageSender {
            unreceived_messages: self.unreceived_messages.clone(),
            sender: self.msg_send.clone(),
        }
    }

    pub async fn execute(&mut self, program: &Program) -> Result<(), ExecutorError> {
        self.on_start(program).await?;
        self.on_message(program).await?;
        Ok(())
    }

    async fn on_start(&mut self, program: &Program) -> Result<(), ExecutorError> {
        if self.is_fresh {
            self.is_fresh = false;
        } else {
            return Ok(());
        }

        self.evaluate_constants(program).await?;

        let on_start = StringChunk::new("on_start".to_string());
        let Some(procedure) = program.procedure(&on_start) else {
            return Ok(());
        };

        self.execute_one(procedure.statement(), program).await?;

        Ok(())
    }

    async fn evaluate_constants(&mut self, program: &Program) -> Result<(), ExecutorError> {
        self.constants = program
            .constants
            .iter()
            .map(|(name, (line, expr))| {
                (name.clone(), ConstantSlot::Unevaluated(*line, expr.clone()))
            })
            .collect();

        self.evaluating_constants = true;
        for name in program.constants.keys() {
            self.constant(name).await?;
        }
        self.evaluating_constants = false;

        Ok(())
    }

    /// value of a constant, evaluating it (and the constants it uses) if it has not been yet
    #[async_recursion]
    async fn constant(&mut self, name: &StringChunk) -> Result<ConstantValue, ExecutorError> {
        let slot = self
            .constants
            .get_mut(name)
            .ok_or(ExecutorError::ConstantNotFound(name.clone()))?;
        let (line, expr) = match slot {
            ConstantSlot::Evaluated(value) => return Ok(value.clone()),
            ConstantSlot::Evaluating => return Err(ExecutorError::CyclicConstant(name.clone())),
            ConstantSlot::Unevaluated(line, expr) => (*line, expr.clone()),
        };
        *slot = ConstantSlot::Evaluating;

        let value = expr.evaluate_constant(self).await.map_err(|e| e.at(line))?;
        self.constants
            .insert(name.clone(), ConstantSlot::Evaluated(value.clone()));
        Ok(value)
    }

    async fn on_message(&mut self, program: &Program) -> Result<(), ExecutorError> {
        let on_message = StringChunk::new("on_message".to_string());
        let Some(procedure) = program.procedure(&on_message) else {
            return Ok(());
        };
        while self.unreceived_messages.load(Ordering::Relaxed) != 0
            && self.msg_recv.wait_nonempty().await
        {
            if let Some(None) = self.msg_recv.peek() {
                // "empty" reply: nothing to handle
                self.take().await;
                continue;
            }
            self.execute_one(procedure.statement(), program).await?;
        }

        Ok(())
    }

    async fn execute_one(
        &mut self,
        statement: &Statement,
        program: &Program,
    ) -> Result<(), ExecutorError> {
        let mut stack = vec![statement];

        while let Some(statement) = stack.pop() {
            if !matches!(statement.variant(), StatementVariant::Compound(_)) {
                self.debugger
                    .lock()
                    .await
                    .notify_will_execute(statement.line());

                while self.debugger.lock().await.paused() == Some(statement.line()) {
                    crate::platform::sleep(Duration::from_millis(50)).await;
                }
            }

            let line = statement.line();
            let at = move |e: ExecutorError| e.at(line);

            match statement.variant() {
                StatementVariant::Compound(substatements) => {
                    stack.extend(substatements.iter().rev());
                }
                StatementVariant::Debug(s) => {
                    crate::platform::debug(s.evaluate(self).await.map_err(at)?.value())
                }
                StatementVariant::Print(s) => {
                    crate::platform::print(s.evaluate(self).await.map_err(at)?.value())
                }
                StatementVariant::If(expr, yes, no) => {
                    if expr.evaluate(self).await.map_err(at)? == NumberChunk::new(0) {
                        stack.push(no);
                    } else {
                        stack.push(yes);
                    }
                }
                StatementVariant::Store(expr) => {
                    self.register = expr.evaluate(self).await.map_err(at)?;
                }
                StatementVariant::Send(str_expr) => {
                    let client = self.reqwest.clone();
                    let s = str_expr.evaluate(self).await.map_err(at)?;
                    self.unreceived_messages.fetch_add(1, Ordering::Relaxed);
                    let msg_send = self.msg_send.clone();
                    crate::platform::spawn(async move {
                        // a failed reply is reported at the send, not at the recv that gets it
                        let reply = match client.get(s.value()).send().await {
                            Ok(ok) if let Err(e) = ok.error_for_status_ref() => {
                                Some(Err(ExecutorError::Reqwest(Arc::new(e))))
                            }
                            Ok(ok) => match ok.text().await {
                                Ok(text) if text.trim() == "empty" => None,
                                Ok(text) => match text.trim().parse::<i64>() {
                                    Ok(n) => Some(Ok(NumberChunk::new(n))),
                                    Err(e) => Some(Err(ExecutorError::ParseInt(e))),
                                },
                                Err(e) => Some(Err(ExecutorError::Reqwest(Arc::new(e)))),
                            },
                            Err(e) => Some(Err(ExecutorError::Reqwest(Arc::new(e)))),
                        };
                        msg_send
                            .send(reply.map(|reply| reply.map_err(at)))
                            .expect("unbounded channel sending failed, this should not happen");
                    });
                }
                StatementVariant::Invoke(method) => stack.push(
                    program
                        .procedure(method)
                        .ok_or(ExecutorError::ProcedureNotFound(method.clone()))
                        .map_err(at)?
                        .statement(),
                ),
            }
        }

        Ok(())
    }
}

impl StringExpr {
    #[async_recursion]
    pub async fn evaluate(
        &self,
        program_state: &mut ProgramState,
    ) -> Result<StringChunk, ExecutorError> {
        Ok(StringChunk::new(match self {
            // a string constant can go where a string is expected
            Self::Number(NumberExpr::Constant(name)) => match program_state.constant(name).await? {
                ConstantValue::Number(n) => n.value().to_string(),
                ConstantValue::String(s) => return Ok(s),
            },
            Self::Number(n) => n.evaluate(program_state).await?.value().to_string(),
            Self::String(s) => return Ok(s.clone()),
            Self::Concat(a, b) => {
                let a = a.evaluate(program_state).await?;
                let b = b.evaluate(program_state).await?;
                format!("{}{}", a.value(), b.value())
            }
        }))
    }

    /// evaluate a constant's definition: a number if it is a number expression, else a string
    async fn evaluate_constant(
        &self,
        program_state: &mut ProgramState,
    ) -> Result<ConstantValue, ExecutorError> {
        Ok(match self {
            Self::Number(NumberExpr::Constant(name)) => program_state.constant(name).await?,
            Self::Number(n) => ConstantValue::Number(n.evaluate(program_state).await?),
            _ => ConstantValue::String(self.evaluate(program_state).await?),
        })
    }
}

impl NumberExpr {
    #[async_recursion]
    pub async fn evaluate(
        &self,
        program_state: &mut ProgramState,
    ) -> Result<NumberChunk, ExecutorError> {
        Ok(match self {
            Self::Constant(name) => match program_state.constant(name).await? {
                ConstantValue::Number(n) => n,
                ConstantValue::String(_) => {
                    return Err(ExecutorError::ConstantNotNumber(name.clone()));
                }
            },
            Self::Reg if program_state.evaluating_constants => {
                return Err(ExecutorError::RegInConstant);
            }
            Self::Recv if program_state.evaluating_constants => {
                return Err(ExecutorError::RecvInConstant);
            }
            Self::Reg => program_state.register,
            Self::Recv => program_state
                .recv()
                .await
                .ok_or(ExecutorError::MpscChannelClosed)??,
            Self::BitwiseNot(a) | Self::LogicalNot(a) => {
                let a = a.evaluate(program_state).await?;

                NumberChunk::new(match self {
                    Self::BitwiseNot(_) => !a.value(),
                    Self::LogicalNot(_) => (a.value() == 0) as i64,
                    _ => unreachable!(),
                })
            }
            Self::Literal(n) => *n,
            Self::BitwiseAnd(a, b)
            | Self::BitwiseOr(a, b)
            | Self::BitwiseXor(a, b)
            | Self::ShiftLeft(a, b)
            | Self::ShiftRight(a, b)
            | Self::SignedShiftRight(a, b)
            | Self::Eq(a, b)
            | Self::Neq(a, b)
            | Self::Gt(a, b)
            | Self::Lt(a, b)
            | Self::Geq(a, b)
            | Self::Leq(a, b)
            | Self::Mod(a, b)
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
                    Self::Neq(..) => (a != b) as i64,
                    Self::Eq(..) => (a == b) as i64,
                    Self::Gt(..) => (a > b) as i64,
                    Self::Lt(..) => (a < b) as i64,
                    Self::Geq(..) => (a >= b) as i64,
                    Self::Leq(..) => (a <= b) as i64,
                    // shifting by a negative amount or 64+ shifts every bit out
                    Self::ShiftLeft(..) => u32::try_from(b)
                        .ok()
                        .and_then(|b| a.checked_shl(b))
                        .unwrap_or(0),
                    Self::ShiftRight(..) => u32::try_from(b)
                        .ok()
                        .and_then(|b| (a as u64).checked_shr(b))
                        .unwrap_or(0) as i64,
                    Self::SignedShiftRight(..) => u32::try_from(b)
                        .ok()
                        .and_then(|b| a.checked_shr(b))
                        .unwrap_or(if a < 0 { -1 } else { 0 }),
                    Self::Mod(..) => a.checked_rem(b).unwrap_or(0),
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

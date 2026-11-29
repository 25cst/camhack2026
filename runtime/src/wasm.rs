//! JavaScript bindings, built with `wasm-pack build --target web`.

use std::{
    cell::{Cell, RefCell},
    collections::BTreeSet,
    fmt::Debug,
    pin::Pin,
    rc::Rc,
    sync::Arc,
    task::{Context, Poll},
    time::Duration,
};

use tokio::sync::Mutex;
use wasm_bindgen::prelude::*;

use crate::{
    definitions::{NumberChunk, Program, Statement, StatementVariant},
    executor::{Debugger, ExecutorError, ExecutorInstance, MessageSender},
    parser,
    platform::{self, Stream},
};

/// A parse error. `start` and `end` are offsets in Unicode code points (not
/// UTF-16 units), `end` exclusive. `message` is `{:?}` of the error category.
#[wasm_bindgen]
pub struct ParseError {
    pub start: usize,
    pub end: usize,
    message: String,
}

#[wasm_bindgen]
impl ParseError {
    #[wasm_bindgen(getter)]
    pub fn message(&self) -> String {
        self.message.clone()
    }
}

fn parse(source: &String) -> Result<Program, ParseError> {
    parser::parse(source).map_err(|e| ParseError {
        start: e.region.start,
        end: e.region.end,
        message: format!("{:?}", e.data),
    })
}

/// An error from running a program. `line` is 1-based, or undefined if the
/// error isn't tied to a line. `message` is `{:?}` of the `ExecutorError`.
#[wasm_bindgen]
pub struct RuntimeError {
    line: Option<u32>,
    message: String,
}

#[wasm_bindgen]
impl RuntimeError {
    #[wasm_bindgen(getter)]
    pub fn line(&self) -> Option<u32> {
        self.line
    }

    #[wasm_bindgen(getter)]
    pub fn message(&self) -> String {
        self.message.clone()
    }
}

impl From<ExecutorError> for RuntimeError {
    fn from(e: ExecutorError) -> Self {
        let (line, e) = match e {
            ExecutorError::AtLine(line, e) => (Some(line as u32 + 1), *e),
            e => (None, e),
        };
        RuntimeError { line, message: format!("{e:?}") }
    }
}

/// Other failures cross into JS as their `{:?}` string.
fn to_js(e: impl Debug) -> JsValue {
    JsValue::from_str(&format!("{e:?}"))
}

/// Parse without running. Throws a `ParseError`.
#[wasm_bindgen]
pub fn check(source: String) -> Result<(), ParseError> {
    parse(&source).map(|_| ())
}

/// Lines (1-based, ascending) a breakpoint can go on: those where a statement
/// starts, as the executor sees them. Throws a `ParseError`.
#[wasm_bindgen]
pub fn statement_lines(source: String) -> Result<Vec<u32>, ParseError> {
    fn walk(statement: &Statement, lines: &mut BTreeSet<u32>) {
        match statement.variant() {
            // The executor never pauses on a block, only on what's in it.
            StatementVariant::Compound(statements) => {
                statements.iter().for_each(|s| walk(s, lines));
            }
            StatementVariant::If(_, yes, no) => {
                lines.insert(statement.line() as u32 + 1);
                walk(yes, lines);
                walk(no, lines);
            }
            _ => {
                lines.insert(statement.line() as u32 + 1);
            }
        }
    }

    let program = parse(&source)?;
    let mut lines = BTreeSet::new();
    for procedure in program.procedures().values() {
        walk(procedure.statement(), &mut lines);
    }
    Ok(lines.into_iter().collect())
}

thread_local! {
    /// The node of the session being polled, so output can say who printed it.
    static CURRENT_NODE: RefCell<Option<Rc<str>>> = const { RefCell::new(None) };
}

/// Polls `fut` with `node` as `CURRENT_NODE`. Everything a program prints
/// happens inside its `execute()`, so this covers all of its output.
struct AsNode<F> {
    node: Rc<str>,
    fut: Pin<Box<F>>,
}

impl<F: Future> Future for AsNode<F> {
    type Output = F::Output;

    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<F::Output> {
        let outer = CURRENT_NODE.with(|n| n.replace(Some(self.node.clone())));
        let result = self.fut.as_mut().poll(cx);
        CURRENT_NODE.with(|n| *n.borrow_mut() = outer);
        result
    }
}

/// Where every running session's `print` and `debug` lines go, as
/// `(stream: "print" | "debug", line: string, node: string | null)`; `null`
/// drops them. One sink for all of them, since sessions run side by side;
/// `node` is the name of the session that printed the line.
#[wasm_bindgen]
pub fn set_output(on_output: Option<js_sys::Function>) {
    platform::set_output(on_output.map(|on_output| -> Box<dyn Fn(Stream, &str)> {
        Box::new(move |stream, line| {
            let stream = match stream {
                Stream::Print => "print",
                Stream::Debug => "debug",
            };
            let node = CURRENT_NODE.with(|n| n.borrow().as_deref().map_or(JsValue::NULL, JsValue::from_str));
            let _ = on_output.call3(&JsValue::NULL, &stream.into(), &line.into(), &node);
        })
    }));
}

/// Header carrying the name of the node a request came from.
const NODE_HEADER: &str = "x-node";

/// How often the session looks at the debugger to see whether it paused.
const PAUSE_POLL: Duration = Duration::from_millis(20);

/// One run of one program that can stop at breakpoints. Lines crossing into
/// JS are 1-based; the parser's are 0-based.
#[wasm_bindgen]
pub struct Session {
    inner: Rc<Inner>,
}

struct Inner {
    /// Taken by `run`.
    instance: RefCell<Option<ExecutorInstance>>,
    debugger: Arc<Mutex<Debugger>>,
    /// Puts messages on the program's queue.
    sender: MessageSender,
    /// The paused line last reported to JS.
    reported: Cell<Option<u64>>,
    finished: Cell<bool>,
    /// Its file name, which tags its output.
    node: Rc<str>,
    /// `(line: number | null)`: paused on a 1-based line, or running again.
    on_pause: js_sys::Function,
}

impl Inner {
    fn report(&self, line: Option<u64>) {
        self.reported.set(line);
        // As a JS number: a u64 would cross as a BigInt.
        let arg = line.map_or(JsValue::NULL, |l| JsValue::from_f64((l + 1) as f64));
        let _ = self.on_pause.call1(&JsValue::NULL, &arg);
    }

    /// Let the paused program go on, stopping at the next statement if `step`.
    async fn resume(self: Rc<Self>, step: bool) {
        let mut debugger = self.debugger.lock().await;
        if debugger.paused().is_none() {
            return;
        }
        if step {
            debugger.step();
        } else {
            debugger.resume();
        }
        drop(debugger);
        self.report(None);
    }

    /// Report pauses to JS until the run finishes.
    async fn watch(self: Rc<Self>) {
        while !self.finished.get() {
            let paused = self.debugger.lock().await.paused();
            if paused.is_some() && paused != self.reported.get() {
                self.report(paused);
            }
            platform::sleep(PAUSE_POLL).await;
        }
    }
}

#[wasm_bindgen]
impl Session {
    /// Parse `source`, the program of node `node`. Its requests carry the
    /// node's name in an `x-node` header. Throws a `ParseError`.
    #[wasm_bindgen(constructor)]
    pub fn new(
        source: String,
        node: String,
        on_pause: js_sys::Function,
    ) -> Result<Session, ParseError> {
        let program = parse(&source)?;
        let mut headers = reqwest::header::HeaderMap::new();
        if let Ok(value) = reqwest::header::HeaderValue::from_str(&node) {
            headers.insert(NODE_HEADER, value);
        }
        let instance = match reqwest::Client::builder().default_headers(headers).build() {
            Ok(client) => ExecutorInstance::with_client(program, client),
            Err(_) => ExecutorInstance::new(program),
        };
        let debugger = instance.get_debugger();
        let sender = instance.get_sender();
        Ok(Session {
            inner: Rc::new(Inner {
                instance: RefCell::new(Some(instance)),
                debugger,
                sender,
                reported: Cell::new(None),
                finished: Cell::new(false),
                on_pause,
                node: node.into(),
            }),
        })
    }

    /// Put `value` on the program's queue, e.g. a message from another node.
    pub fn deliver(&self, value: i64) {
        let sender = self.inner.sender.clone();
        platform::spawn(async move {
            let _ = sender.send(Ok(NumberChunk::new(value))).await;
        });
    }

    /// Keep the program waiting for messages, even with none on the way, until
    /// `release`.
    pub fn hold(&self) {
        self.inner.sender.hold();
    }

    /// End a `hold`.
    pub fn release(&self) {
        let _ = self.inner.sender.release();
    }

    /// Messages on the way or waiting in the queue, counting each `hold`. When
    /// it's just the holds, the program is idle: waiting for a message that
    /// nothing has sent.
    pub fn pending(&self) -> f64 {
        self.inner.sender.pending() as f64
    }

    /// Replace the breakpoints (1-based lines). Can be called while running.
    pub fn set_breakpoints(&self, lines: Vec<u32>) {
        let debugger = self.inner.debugger.clone();
        platform::spawn(async move {
            let mut debugger = debugger.lock().await;
            debugger.clear_breakpoints();
            for line in lines.into_iter().filter(|&l| l > 0) {
                debugger.add_breakpoint(line as u64 - 1);
            }
        });
    }

    /// Continue from a breakpoint.
    pub fn resume(&self) {
        platform::spawn(self.inner.clone().resume(false));
    }

    /// Continue from a breakpoint and stop again before the next statement.
    pub fn step(&self) {
        platform::spawn(self.inner.clone().resume(true));
    }

    /// Run the program with `messages` already waiting in its queue. Output
    /// goes to the sink given to `set_output`. Resolves when the program ends;
    /// rejects with a `RuntimeError` if the program fails, or a string if the
    /// session can't run. Only call once.
    pub fn run(&self, messages: Vec<i64>) -> js_sys::Promise {
        let inner = self.inner.clone();
        wasm_bindgen_futures::future_to_promise(async move {
            let mut instance = inner
                .instance
                .borrow_mut()
                .take()
                .ok_or("Session already ran")?;
            let sender = instance.get_sender();
            for m in messages {
                sender.send(Ok(NumberChunk::new(m))).await.map_err(to_js)?;
            }

            platform::spawn(inner.clone().watch());

            let result = AsNode { node: inner.node.clone(), fut: Box::pin(instance.execute()) }.await;
            inner.finished.set(true);
            // Requests can still be in flight when execute() returns (after an error,
            // or with no on_message), and they panic if the receiver in `instance` is
            // gone when they reply. Leak it instead: the page kills the worker after a run.
            // TODO: drop it normally once the executor tolerates a closed channel.
            std::mem::forget(instance);
            result.map_err(|e| JsValue::from(RuntimeError::from(e)))?;
            Ok(JsValue::UNDEFINED)
        })
    }
}

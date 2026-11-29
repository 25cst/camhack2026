//! JavaScript bindings, built with `wasm-pack build --target web`.

use std::fmt::Debug;

use wasm_bindgen::prelude::*;

use crate::{
    definitions::{NumberChunk, Program},
    executor::ProgramState,
    parser,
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

/// Runtime errors cross into JS as their `{:?}` string.
fn to_js(e: impl Debug) -> JsValue {
    JsValue::from_str(&format!("{e:?}"))
}

/// Parse without running. Throws a `ParseError`.
#[wasm_bindgen]
pub fn check(source: String) -> Result<(), ParseError> {
    parse(&source).map(|_| ())
}

/// Parse and run a program to completion, with `messages` already waiting in
/// its queue, and return what it printed, one line per `print`. Throws a
/// `ParseError` if it doesn't parse, or a string if it fails at runtime.
#[wasm_bindgen]
pub async fn run(source: String, messages: Vec<i64>) -> Result<String, JsValue> {
    let program = parse(&source)?;
    let mut state = ProgramState::new();
    let sender = state.get_sender();
    for m in messages {
        sender.send(Ok(NumberChunk::new(m))).await.map_err(to_js)?;
    }

    let result = state.execute(&program).await;
    // Requests can still be in flight when execute() returns (after an error,
    // or with no on_message), and they panic if the receiver in `state` is gone
    // when they reply. Leak it instead: the page kills the worker after a run.
    // TODO: drop it normally once the executor tolerates a closed channel.
    std::mem::forget(state);
    result.map_err(to_js)?;

    // TODO: return the program's output once `print` exists.
    Ok(String::new())
}

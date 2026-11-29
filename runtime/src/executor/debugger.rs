use std::collections::HashSet;
use tokio::sync::{broadcast, mpsc};

pub enum DebuggerRequest {
    AddBreakpoint(u64),
    RemoveBreakpoint(u64),
    ClearBreakpoints,
    Step,
}

pub struct DebuggerState {
    breakpoints: HashSet<u64>,
    current_breakpoint: Option<u64>, // if None then it is not paused
}

pub struct Debugger {
    breakpoints: HashSet<u64>, // set of line numbers
    current_breakpoint: Option<u64>, // if None then it is not paused

    request_rx: mpsc::Receiver<DebuggerRequest>,
    response_tx: broadcast::Sender<DebuggerState>,
}

impl Debugger {
    async fn consume_messages(&mut self) {
        while let Ok(req) = self.request_rx.try_recv() {
            match req {
                DebuggerRequest::AddBreakpoint(line) => {
                    self.breakpoints.insert(line);
                }
                DebuggerRequest::RemoveBreakpoint(line) => {
                    self.breakpoints.remove(&line);
                }
                DebuggerRequest::ClearBreakpoints => self.breakpoints.clear(),
                DebuggerRequest::Step => self.current_breakpoint = None,
            }
        }
    }
}

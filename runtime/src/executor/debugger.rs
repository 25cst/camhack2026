use std::collections::HashSet;

#[derive(Debug)]
pub struct Debugger {
    breakpoints: HashSet<u64>,       // set of line numbers
    current_breakpoint: Option<u64>, // if None then it is not paused
}

impl Debugger {
    pub fn new() -> Self {
        Self {
            breakpoints: HashSet::new(),
            current_breakpoint: None,
        }
    }

    pub fn notify_will_execute(&mut self, line: u64) {
        if self.breakpoints.contains(&line) {
            self.current_breakpoint = Some(line)
        }
    }

    pub fn breakpoints(&self) -> &HashSet<u64> {
        &self.breakpoints
    }

    pub fn current_breakpoint(&self) -> Option<u64> {
        self.current_breakpoint
    }

    pub fn add_breakpoint(&mut self, line: u64) {
        self.breakpoints.insert(line);
    }

    pub fn remove_breakpoint(&mut self, line: u64) {
        self.breakpoints.remove(&line);
        if Some(line) == self.current_breakpoint {
            self.current_breakpoint = None;
        }
    }

    pub fn clear_breakpoints(&mut self) {
        self.breakpoints.clear();
        self.current_breakpoint = None;
    }

    pub fn step(&mut self) {
        self.current_breakpoint = None;
    }
}

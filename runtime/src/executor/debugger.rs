use std::collections::HashSet;

#[derive(Debug)]
pub struct Debugger {
    breakpoints: HashSet<u64>, // set of line numbers
    paused: Option<u64>,       // line it is paused before, if None then it is not paused
    step_pending: bool,        // pause before the next statement, breakpoint or not
}

impl Debugger {
    pub fn new() -> Self {
        Self {
            breakpoints: HashSet::new(),
            paused: None,
            step_pending: false,
        }
    }

    pub fn notify_will_execute(&mut self, line: u64) {
        if self.step_pending || self.breakpoints.contains(&line) {
            self.step_pending = false;
            self.paused = Some(line)
        }
    }

    pub fn breakpoints(&self) -> &HashSet<u64> {
        &self.breakpoints
    }

    pub fn paused(&self) -> Option<u64> {
        self.paused
    }

    pub fn add_breakpoint(&mut self, line: u64) {
        self.breakpoints.insert(line);
    }

    /// does not unpause, even if paused on this line
    pub fn remove_breakpoint(&mut self, line: u64) {
        self.breakpoints.remove(&line);
    }

    /// does not unpause
    pub fn clear_breakpoints(&mut self) {
        self.breakpoints.clear();
    }

    /// run until the next breakpoint
    pub fn resume(&mut self) {
        self.paused = None;
    }

    /// run until the next statement
    pub fn step(&mut self) {
        self.paused = None;
        self.step_pending = true;
    }
}

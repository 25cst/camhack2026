use crate::definitions::{NumberChunk, Program, StringChunk};

pub struct ExecutorInstance {
    program: Program,
    program_counters: Vec<ProgramCounter>,
    register: NumberChunk,
}

pub struct ProgramCounter {
    procedure: StringChunk,
    instr_counter: usize,
}

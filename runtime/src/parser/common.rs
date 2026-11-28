#[derive(Copy, Clone, Debug, PartialEq)]
pub struct Region {
    pub start: usize,
    pub end: usize /* exclusive */
}

impl Region {
    pub fn new(start: usize, end: usize) -> Self {
        Self { start, end }
    }

    pub fn eval_vch(&self, s: &Vec<char>) -> String {  // copying, what copying?
        s[self.start..self.end].iter().collect()
    }
}

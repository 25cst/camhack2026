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

#[derive(Debug, Clone)]
pub struct ErrorWithRegion<D: ErrorData> {
    pub region: Region,
    pub data: D
}

impl<D: ErrorData> ErrorWithRegion<D> {
    pub fn new(region: Region, data: D) -> Self {
        Self { region, data }
    }

    pub fn map<R: ErrorData, F: FnOnce(D) -> R>(self, f: F) -> ErrorWithRegion<R> {
        ErrorWithRegion { region: self.region, data: f(self.data) }
    }
}
impl<T, D: ErrorData> Into<Result<T, ErrorWithRegion<D>>> for ErrorWithRegion<D> {
    fn into(self) -> Result<T, ErrorWithRegion<D>> {
        Result::Err(self)
    }
}

pub trait ErrorData {
    fn with(self, region: Region) -> ErrorWithRegion<Self> where Self: Sized {
        ErrorWithRegion::new(region, self)
    }
}

pub struct Flags {
    pub(super) disable_reg: bool
}

impl Flags {
    pub fn new() -> Self {
        Self { disable_reg: false }
    }

    pub fn with_reg_disabled(&mut self, value: bool) -> &mut Self {
        self.disable_reg = value;
        self
    }
}

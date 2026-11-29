//! Bits that differ between native and wasm builds.

#[cfg(not(target_arch = "wasm32"))]
pub use native::*;
#[cfg(target_arch = "wasm32")]
pub use web::*;

#[cfg(not(target_arch = "wasm32"))]
mod native {
    use std::time::Duration;

    /// Spawn a background task on the tokio runtime.
    pub fn spawn<F: Future<Output = ()> + Send + 'static>(fut: F) {
        tokio::spawn(fut);
    }

    pub async fn sleep(duration: Duration) {
        tokio::time::sleep(duration).await;
    }

    /// Output of a `print` statement.
    pub fn print(line: &str) {
        println!("{line}");
    }

    /// Output of a `debug` statement.
    pub fn debug(line: &str) {
        eprintln!("{line}");
    }
}

/// In the browser there is no tokio runtime to drive tasks or timers, and no
/// stdout: the JS event loop runs futures, and output goes to whatever sink
/// `wasm.rs` installed for the run.
#[cfg(target_arch = "wasm32")]
mod web {
    use std::{cell::RefCell, time::Duration};

    use wasm_bindgen::prelude::*;

    #[wasm_bindgen]
    extern "C" {
        #[wasm_bindgen(js_name = setTimeout)]
        fn set_timeout(callback: &js_sys::Function, ms: i32);
    }

    /// Spawn a background task. reqwest's futures aren't `Send` in the browser.
    pub fn spawn<F: Future<Output = ()> + 'static>(fut: F) {
        wasm_bindgen_futures::spawn_local(fut);
    }

    pub async fn sleep(duration: Duration) {
        let ms = duration.as_millis().min(i32::MAX as u128) as i32;
        let timer = js_sys::Promise::new(&mut |resolve, _| set_timeout(&resolve, ms));
        let _ = wasm_bindgen_futures::JsFuture::from(timer).await;
    }

    #[derive(Debug, Clone, Copy, PartialEq, Eq)]
    pub enum Stream {
        Print,
        Debug,
    }

    type Sink = Box<dyn Fn(Stream, &str)>;

    thread_local! {
        static OUTPUT: RefCell<Option<Sink>> = const { RefCell::new(None) };
    }

    /// Where `print` and `debug` go from now on; `None` drops them.
    pub fn set_output(sink: Option<Sink>) {
        OUTPUT.with(|output| *output.borrow_mut() = sink);
    }

    fn write(stream: Stream, line: &str) {
        OUTPUT.with(|output| {
            if let Some(sink) = &*output.borrow() {
                sink(stream, line);
            }
        });
    }

    /// Output of a `print` statement.
    pub fn print(line: &str) {
        write(Stream::Print, line);
    }

    /// Output of a `debug` statement.
    pub fn debug(line: &str) {
        write(Stream::Debug, line);
    }
}

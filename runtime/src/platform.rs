//! Bits that differ between native and wasm builds.

/// Spawn a background task. Native builds use tokio; in the browser there is
/// no tokio runtime and reqwest's futures aren't `Send`, so the JS event loop
/// drives them instead.
#[cfg(not(target_arch = "wasm32"))]
pub fn spawn<F: Future<Output = ()> + Send + 'static>(fut: F) {
    tokio::spawn(fut);
}

#[cfg(target_arch = "wasm32")]
pub fn spawn<F: Future<Output = ()> + 'static>(fut: F) {
    wasm_bindgen_futures::spawn_local(fut);
}

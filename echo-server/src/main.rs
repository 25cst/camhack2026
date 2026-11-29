use std::time::Duration;

use axum::{
    Router,
    extract::Path,
    http::{HeaderName, HeaderValue},
    routing::any,
};
use tower_http::cors::CorsLayer;

// /{delay}/{value} -> sleeps `delay` ms, then responds with `value`
async fn delay_handler(Path((delay, value)): Path<(u64, String)>) -> String {
    tokio::time::sleep(Duration::from_millis(delay)).await;
    value
}

#[tokio::main]
async fn main() {
    // ECHO_ADDR (full host:port) wins over ECHO_PORT (port only, on 127.0.0.1)
    let addr = std::env::var("ECHO_ADDR").unwrap_or_else(|_| {
        let port = std::env::var("ECHO_PORT").unwrap_or_else(|_| "8080".to_string());
        format!("127.0.0.1:{port}")
    });

    // mirrors any origin, method and header, allows credentials and private network access
    let cors = CorsLayer::very_permissive().allow_private_network(true);

    let app = Router::new()
        .route("/{delay}/{*value}", any(delay_handler))
        .layer(cors)
        .layer(axum::middleware::map_response(relax_headers));

    let listener = tokio::net::TcpListener::bind(&addr).await.unwrap();
    println!("echo-server listening on {addr}");
    axum::serve(listener, app).await.unwrap();
}

async fn relax_headers(mut res: axum::response::Response) -> axum::response::Response {
    let headers = res.headers_mut();
    for (name, value) in [
        ("cross-origin-resource-policy", "cross-origin"),
        ("cross-origin-opener-policy", "unsafe-none"),
        ("cross-origin-embedder-policy", "unsafe-none"),
        ("timing-allow-origin", "*"),
        ("cache-control", "no-store"),
    ] {
        headers.insert(
            HeaderName::from_static(name),
            HeaderValue::from_static(value),
        );
    }
    res
}

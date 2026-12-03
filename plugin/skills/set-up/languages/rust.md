# Rust

## Rules

- `src/foo.rs` + `src/foo/`, never `mod.rs`.
- One main struct per module. Nest submodules as `foo/bar.rs`, and export public ones with `pub mod bar;` in `foo.rs`.
- No `unwrap` or `expect` outside tests.
- Application only: Use `anyhow` for errors.
- Library only: Use `thiserror` for errors.

## Commands

- Format: `cargo fmt`
- Typecheck: `cargo check`
- Lint: `cargo clippy --all-targets -- -D warnings`
- Test one: `cargo test <name>`
- Test all: `cargo test`

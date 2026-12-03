# Python

## Rules

- Type hints everywhere.
- Raise specific exceptions; no bare `except`.

## Tools

Offer these combinations:

- uv, basedpyright (default)
- uv, pyright
- uv, mypy
- Poetry, pyright

## Commands

`<run>` is `uv run` for uv and `poetry run` for Poetry.

- Format: `<run> ruff format .`
- Typecheck: `<run> basedpyright`, `<run> pyright` with pyright, or `<run> mypy .` with mypy
- Lint: `<run> ruff check .`
- Test one: `<run> pytest <file>`
- Test all: `<run> pytest`

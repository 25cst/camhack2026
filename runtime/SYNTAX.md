# Syntax

A program is a list of procedures. Statements need no separators; `#` starts a line comment.

```
main {
    reg = recv * 2
    if reg > 10 {
        send "http://example.com/foo?x=" .. reg
    } else if reg == 0 {
        invoke other
    } else {
        print reg
    }
}

other { debug "hi" }
```

## Statements
| Statement | |
|---|---|
| `reg = <num>` | store into the register |
| `send <url>` | calls to node with given url, parameter given in query string |
| `print <str>` | output a string/number expression |
| `debug <str>` | output a string/number expression (as debug output) |
| `invoke <name>` | call a procedure |
| `if <num> { … } [else if <num> { … }]* [else { … }]` | branch, braces required |

## Expressions
- **Numbers** (`i64`): `42`, `0xFF`, `0b101` (prefix case-insensitive), `reg`, `recv`, `( … )`.
- **Strings**: `"…"` with `\` escaping the next character literally (`\"` → `"`, `\n` → `n`); no multi-line strings.
- **String expression**: `"…"` and number expressions joined with `..` (no parentheses around a `..` chain).

Number operators, tightest first (binary ones are left-associative):

| | |
|---|---|
| `+ - ~ !` | unary (`~` bitwise not, `!` logical not) |
| `* / % << >> >>>` | `>>` unsigned shift, `>>>` signed shift |
| `+ -` | |
| `&` | |
| `^` | |
| `\|` | |
| `== != < > <= >=` | |

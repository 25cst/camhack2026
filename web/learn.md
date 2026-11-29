# Echo Lang

How many chainsaws can you hold at the same time? You can hold two with your hands, and a few more if you stick them on your head and legs, but juggling the chainsaws allows you to hold as many as you can juggle.

The `ping` command on your computer sends an arbitrary string to any website and they sends you back the same string - if you want to store 100GB of stuff on a 10GB hard drive, just throw the 90GB of files that doesn't fit to a server with high ping, then wait for it to come back, and repeat this until the file is no longer needed.

In Echo Lang you are only allowed one global variable for the entire program, write algorithms to solve Leetcode problems with O(1) space complexity.

## Programs

A program is a set of named blocks (**procedures**). `on_start` runs once;
`on_message` runs for each message in the queue. `#` starts a comment.

```
on_message {
    reg = reg + recv
    print reg
}
```

- `reg`: your one number. Starts at `0`, kept between messages.
- `recv`: takes the next message off the queue (waits if empty).
- `print`: writes a line of output. This is what the tests check.
- `debug`: like `print`, but the judge ignores it.

## Sending

```
send "https://250.echo-server.siri.ws/" .. reg
```

`send` makes a request; **the reply arrives as a message**. Replies can come
back in any order. `https://<ms>.echo-server.siri.ws/<value>` replies with
`<value>` after `<ms>` ms, so the network holds what your register can't.
Leave at least 10 ms between values that must stay in order.

`..` joins strings and numbers. Inside a string, `\` escapes the next
character.

## Control flow

```
const LIMIT = 9

on_message {
    reg = recv
    if reg > LIMIT {
        print LIMIT
    } else if reg == 0 {
        invoke zero
    } else {
        print reg
    }
}

zero { debug "got a zero" }
```

- `if` / `else if` / `else`: runs when the condition isn't `0`. Comparisons
  give `1` or `0`.
- `invoke name`: runs another procedure.
- `const NAME = …`: a value worked out once before the program starts. It can
  use other constants but not `reg` or `recv`. A string constant only works
  inside a `..` chain.

## Operators

Tightest first:

| Operators                   | |
| --------------------------- | --- |
| `-` `~` `!`                 | unary |
| `*` `/` `%` `<<` `>>` `>>>` | `>>` unsigned, `>>>` signed |
| `+` `-`                     | |
| `&`                         | |
| `^`                         | |
| `\|`                        | |
| `==` `!=` `<` `>` `<=` `>=` | |

Numbers are 64-bit integers: `42`, `0xFF`, `0b101`. Bracket anything you mask:
`reg & 0xFF - 1` means `reg & 0xFE`. Pack several small values into `reg` by
giving each its own bits.

## Multiple nodes

Each file is a separate node with its own `reg`, queue and input.

```
send "node://b/" .. reg
```

puts `reg` on `b.echo`'s queue. Node messages get no reply. Output lines are
tagged by node (`[a] 7`) and only need to be in order per node. Try
[Handshake](/problems/handshake).

Tabs: **+** adds a file, double-click renames, drag reorders, **×** deletes.

Some problems have a **Diagram** tab; update it by sending to the addresses
in the problem description, e.g. `send "http://diagram/wire/sum/" .. reg`.

## Running

**Run** (Ctrl + Enter) runs every test case. Under the editor:

- **Testcase**: inputs (editable, **+** to add), your output, expected output.
- **Network**: every `send` and its reply.
- **Diagram**: for problems that have one.

Click the gutter left of a line number to set a breakpoint. While paused,
**Continue** (F8) or **Step** (F10).

Everything saves in your browser as you type.

Start with [Sleep Sort](/problems/sleep-sort), then the
[problem list](/problems). Stuck? Read the **Editorial** tab.

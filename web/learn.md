# Learn

Every problem here is solved by a small program that does nothing but react to
**messages**. There are no loops, no variables and no arrays: just one
register, a queue of incoming numbers, a way to print, and a way to send
requests.
Getting a lot done with that little is the puzzle.

This page covers everything you need. It takes about ten minutes.

## Your first program

A program is a set of **procedures**, each a name followed by a block in
braces. Two names are special:

- `on_start` runs once, before anything else.
- `on_message` runs whenever there's a message waiting in the queue, and keeps
  running until the queue is empty.

```
// Print every message.
on_message {
    PRINT RECV
}
```

Each time a number arrives, `RECV` takes it off the queue and `PRINT` writes it
out on its own line. That's a complete solution to [Echo](/problems/echo).

Your **output** is every line you print, in order, and it's what the test
cases check.

## The register

You get exactly one place to keep a number: the **register**. `STORE` writes
to it and `REG` reads it back. It starts at `0` and keeps its value between
messages.

```
on_start {
    STORE 0
}

on_message {
    STORE REG + RECV
    PRINT REG
}
```

This prints a running total: after `1`, `2`, `3` arrive it has printed `1`,
`3`, `6`.

## Messages

### Receiving

`RECV` is a number: the next message in the queue. Using it takes the message
off the queue, so two `RECV`s in one block read two different messages. If the
queue is empty, `RECV` waits until something arrives.

### Sending

`SEND` makes an HTTP request to a URL. The URL is a string, and `++` joins
strings and numbers together:

```
SEND "http://echo/?value=" ++ REG
```

Every `SEND` gets an answer, and **the answer comes back to you as a
message**. It goes into your queue like any other, so `on_message` runs for it
too.

Requests travel over the network, so **replies can arrive in any order**: send
`1` then `2` and you may hear back `2` first. That's why your answer is
printed rather than sent. Use `SEND` to talk to other servers (some problems
give you one to use as extra memory) and keep track of what you're still
waiting for.

## Making decisions

`IF` runs a block when its condition isn't `0`, and `ELSE` runs one when it
is. Comparisons give `1` for true and `0` for false.

```
on_message {
    STORE RECV
    IF REG > 9 {
        PRINT 9
    } ELSE {
        PRINT REG
    }
}
```

### Operators

| Kind        | Operators                      |
| ----------- | ------------------------------ |
| Arithmetic  | `+` `-` `*` `/`                |
| Bitwise     | `&` `\|` `^`                   |
| Comparison  | `==` `<` `>` `<=` `>=`         |
| Strings     | `++`                           |

## Procedures

Any other name you give a block is a procedure of your own, which `INVOKE`
runs. Use them to avoid repeating yourself:

```
report {
    PRINT REG
}

on_message {
    STORE RECV * 2
    INVOKE report
}
```

## Files are nodes

Some problems need more than one program. Each **file** in the editor is a
separate node, with its own register and its own queue, and nodes talk to each
other by sending messages. Use the tabs above the editor to manage them:

- **+** adds a file; double-click a tab to rename it.
- Drag tabs to reorder them; **×** deletes one.
- A file's extension is fixed, only the name before it can change.

## Diagrams

Problems built from many nodes, like a logic circuit where each file is a gate,
come with a **Diagram** tab next to the test cases. It shows your nodes at
work but doesn't count as output; your nodes update it by sending to a special
address:

```
SEND "http://diagram/wire/sum/" ++ REG
```

The problem's description lists the addresses it understands. Clicking a node
in the diagram opens its file.

## Running your code

Press **Run** (or **Ctrl + Enter**) to run every test case.
The panel under the editor shows one case at a time; pick it from the list on
the left, where each case turns green when it passes and red when it fails.

- **Testcase**: the inputs (edit them, or add your own with **+**), what your
  program printed, and the expected output.
- **Network**: every request the case made with `SEND`, and the replies.
- **Diagram**: the case's diagram, for problems that have one.

Your code and test cases are saved in your browser as you type.

## Where next

Start with [Echo](/problems/echo), then work through the
[problem list](/problems). When you get stuck, each problem's **Editorial** tab
explains one way to solve it.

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
# Print every message.
on_message {
    print recv
}
```

Each time a number arrives, `recv` takes it off the queue and `print` writes it
out on its own line.

Your **output** is every line you print, in order, and it's what the test
cases check.

## The register

You get exactly one place to keep a number: the **register**. `reg = …` writes
to it and `reg` reads it back. It starts at `0` and keeps its value between
messages.

```
on_start {
    reg = 0
}

on_message {
    reg = reg + recv
    print reg
}
```

This prints a running total: after `1`, `2`, `3` arrive it has printed `1`,
`3`, `6`.

## Messages

### Receiving

`recv` is a number: the next message in the queue. Using it takes the message
off the queue, so two `recv`s in one block read two different messages. If the
queue is empty, `recv` waits until something arrives.

### Sending

`send` makes an HTTP request to a URL. The URL is a string, and `..` joins
strings and numbers together:

```
send "http://echo/?n=" .. reg
```

Every `send` gets an answer, and **the answer comes back to you as a
message**. It goes into your queue like any other, so `on_message` runs for it
too.

Requests travel over the network, so **replies can arrive in any order**: send
`1` then `2` and you may hear back `2` first. That's why your answer is
printed rather than sent.

### The echo server

One server is there for every problem to use:

```
send "https://" .. 250 .. ".echo-server.siri.ws/" .. 7
```

`https://<ms>.echo-server.siri.ws/<value>` answers with `<value>` after
`<ms>` milliseconds. A request that's still waiting is memory you don't have
to keep: the server holds the value and hands it back later. The delay is a
timer, so you can schedule things too. Send every number with a delay
proportional to itself, and the answers come back sorted. That's
[Sleep Sort](/problems/sleep-sort).

Answers come back a few milliseconds late, so give values that must stay in
order at least 10 ms between them.

## Making decisions

`if` runs a block when its condition isn't `0`, and `else` runs one when it
is. Comparisons give `1` for true and `0` for false.

```
on_message {
    reg = recv
    if reg > 9 {
        print 9
    } else {
        print reg
    }
}
```

### Operators

| Kind        | Operators                      |
| ----------- | ------------------------------ |
| Arithmetic  | `+` `-` `*` `/` `%`            |
| Bitwise     | `&` `^` `\|` `~` `<<` `>>` `>>>` |
| Comparison  | `==` `!=` `<` `>` `<=` `>=`    |
| Logic       | `!`                            |
| Strings     | `..`                           |

Numbers can be written in hex (`0xFF`) or binary (`0b101`). `* / % << >>`
bind tightest, then `+ -`, then `& ^ |`, then comparisons, so
`reg & 0xFF - 1` is `reg & 0xFE`: put brackets round anything you mask.
Packing several small numbers into the register, each in its own range of
bits, is how most problems fit their state in one number.

## Procedures

Any other name you give a block is a procedure of your own, which `invoke`
runs. Use them to avoid repeating yourself:

```
report {
    print reg
}

on_message {
    reg = recv * 2
    invoke report
}
```

## Files are nodes

Some problems need more than one program. Each **file** in the editor is a
separate node, with its own register and its own queue, and they all run at
the same time. Each node gets its own input, named after its file in the
Testcase tab. Nodes talk to each other by sending to `node://`:

```
send "node://b/" .. reg
```

This puts `reg` on the queue of `b.echo`. A message to a node gets **no
reply**, so if the other node needs to know who sent it, put that in the
number itself.

With more than one file, each line of output starts with the node that
printed it: `[a] 7`. Each node's lines have to be in the right order, but
lines from different nodes can come in any order. Try
[Handshake](/problems/handshake).

Use the tabs above the editor to manage the files:

- **+** adds a file; double-click a tab to rename it.
- Drag tabs to reorder them; **×** deletes one.
- A file's extension is fixed, only the name before it can change.

## Diagrams

Problems built from many nodes, like a logic circuit where each file is a gate,
come with a **Diagram** tab next to the test cases. It shows your nodes at
work but doesn't count as output; your nodes update it by sending to a special
address:

```
send "http://diagram/wire/sum/" .. reg
```

The problem's description lists the addresses it understands. Clicking a node
in the diagram opens its file.

## Running your code

Press **Run** (or **Ctrl + Enter**) to run every test case.
The panel under the editor shows one case at a time; pick it from the list on
the left, where each case turns green when it passes and red when it fails.

- **Testcase**: the inputs (edit them, or add your own with **+**), what your
  program printed, and the expected output.
- **Network**: every request the case made with `send`, and the replies.
- **Diagram**: the case's diagram, for problems that have one.

Your code and test cases are saved in your browser as you type.

## Where next

Start with [Sleep Sort](/problems/sleep-sort), then work through the
[problem list](/problems), which goes from easy to hard. When you get stuck, each problem's **Editorial** tab
explains one way to solve it.

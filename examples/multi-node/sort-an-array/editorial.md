## Approach: Keep the smallest, pass the rest

### Intuition

Since the output comes in file order, it's enough for cell `i` to end
up holding the `(i+1)`-th smallest number and print it.

So every cell does the same thing: **keep the smallest value seen so
far, and pass every other value down the line.** This doesn't depend on
delivery order at all. Whatever order `c0` sees the values in, it ends
up holding the minimum and passes on exactly the other `n - 1`. Then
`c1` keeps the smallest of those, and so on down the line. It's a
systolic priority queue, a hardware design from the 1980s.

The one thing that can go wrong is **knowing when to print**. Sending
an end marker after the values doesn't work, because it can overtake
values still in flight. Send a count instead: `in` tells `c0` it will
get `n` values in all, and each cell tells the next to expect one fewer.
A cell prints once it has had as many values as it was told to expect,
whichever of the count and the values arrived last.

Two encodings keep the messages apart: values are sent as `v + 1000`
(so they're never negative), and counts as `0x1000 + K`.

### Implementation

`in.echo`:

```
on_start {
    send "node://c0/?n=" .. 0x1000 + recv
}

on_message {
    send "node://c0/?n=" .. recv + 1000
}
```

`c0.echo` (every cell is the same, with `c7` simplified because it only
ever gets one value):

```
# reg (bits):  0-11 HELD   12 HAS   16-19 GOT   20-23 K   32- message
on_message {
    reg = recv * 0x100000000 + reg
    if reg / 0x100000000 >= 0x1000 {
        # the count: pass the next cell's on
        reg = (reg & 0xFFFFFFFF) + (reg / 0x100000000 - 0x1000) * 0x100000
        if (reg / 0x100000 & 0xF) > 1 {
            send "node://c1/?n=" .. 0x1000 + (reg / 0x100000 & 0xF) - 1
        }
    } else if reg & 0x1000 {
        # a value, and I'm holding one: keep the smaller, pass the larger
        if reg / 0x100000000 < (reg & 0xFFF) {
            send "node://c1/?n=" .. (reg & 0xFFF)
            reg = (reg & 0xFFFFF000) + reg / 0x100000000 + 0x10000
        } else {
            send "node://c1/?n=" .. reg / 0x100000000
            reg = (reg & 0xFFFFFFFF) + 0x10000
        }
    } else {
        # my first value
        reg = (reg & 0xFFFFFFFF) + reg / 0x100000000 + 0x1000 + 0x10000
    }
    if (reg / 0x10000 & 0xF) == (reg / 0x100000 & 0xF) {
        print (reg & 0xFFF) - 1000
    }
}
```

### Complexity Analysis

- Messages: `n(n+1)/2` values (`in` sends `n`, and cell `i` passes on
  `n - i - 1`), plus `n` counts. That's 44 for `n = 8`.
- Space: one value per cell. You need as many cells as values, which is
  why `n <= 8`.

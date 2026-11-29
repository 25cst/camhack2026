## Approach: Pass a token round the real circle

### Intuition

The circle is made of nodes, so play the game with a token, one message
that carries the whole count. Whoever holds it adds themselves to the
count. If that makes `k`, they print how many friends have left
including them, leave, and pass the token on with the count reset.
Either way the token goes to the next friend.

A friend who has left still gets the token, because the friend before
them still sends to them. They just pass it on without counting. When
the token reaches someone still in the game and `n - 1` friends have
already left, that someone is the winner.

There's only one message in flight at any time, so reordering can't
happen at all. All the work is in packing the token:

```
token (bits):  0-3 N   4-7 K   8-11 COUNT   12-15 OUT
```

The address of the next friend is computed from `N`: friend `i` passes
to `i % n + 1`, which with no `%` is `i - i / n * n + 1`.

### Implementation

`f3.echo` (every friend is the same apart from its number). `f1` also
has an `on_start` that builds the first token from `n` and `k` and sends
it to itself.

```
# reg = LEFT * 0x10000 + the token
on_message {
    reg = (reg & 0x10000) + recv
    if reg & 0x10000 {
        invoke pass
    } else if (reg / 0x1000 & 0xF) == (reg & 0xF) - 1 {
        # everyone else has left: I win
        print reg & 0xF
    } else if (reg / 0x100 & 0xF) + 1 == (reg / 0x10 & 0xF) {
        # I'm the k-th: leave, and the count starts again after me
        print (reg / 0x1000 & 0xF) + 1
        reg = (reg & 0xF0FF) + 0x1000 + 0x10000
        invoke pass
    } else {
        reg = reg + 0x100
        invoke pass
    }
}

pass {
    send "node://f" .. 3 - 3 / (reg & 0xF) * (reg & 0xF) + 1 .. "/?n=" .. (reg & 0xFFFF)
    reg = reg & 0x10000
}
```

### Complexity Analysis

- Messages: each elimination takes at least `k` passes, plus one for
  every friend who has already left and is still being passed through.
  That's 143 for `n = k = 9`.
- Time: every pass waits for the one before, so this is the slowest kind
  of program here.

**Follow-up:** a friend who leaves could splice themselves out by
telling the friend before them where to send the token from now on. How
much does that save, and what extra does it cost?

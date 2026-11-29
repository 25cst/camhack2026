## Approach: Binary search across two nodes

### Intuition

Each player holds half of the problem. The guesser knows the range, and only
the picker knows the answer. So this is binary search, where every comparison
is a round trip between the two nodes.

```mermaid
sequenceDiagram
    participant G as guesser (n = 10)
    participant P as picker (pick = 6)
    G->>P: 5
    P-->>G: 1 (too low, lo = 6)
    G->>P: 8
    P-->>G: -1 (too high, hi = 7)
    G->>P: 6
    P-->>G: 0
    Note over G: print 6
    Note over P: print 3
```

Only one message is ever on its way, so the order they arrive in can't go
wrong. The puzzle is fitting each side's state into one register:

- **guesser** keeps `LO` and `HI`, 27 bits each, since `10^8 < 2^27`. `MID` is
  never stored: it's always `LO + (HI - LO) / 2`, so it's worked out again
  when needed. The reply is put on top of the register long enough to branch
  on it. Replies are `-1`, `0` or `1`, so they're stored as `reply + 1` to stay
  non-negative.
- **picker** keeps `pick` and a count of guesses. Each guess is put on top so
  it can be compared with `pick` twice.

### Implementation

`guesser.echo`:

```
# reg (bits):  0-26 LO   28-54 HI   56- picker's reply + 1, while it's handled
# MID = LO + (HI - LO) / 2
on_start {
    reg = 1 + recv * 0x10000000
    invoke ask
}

on_message {
    reg = (recv + 1) * 0x100000000000000 + reg
    if reg / 0x100000000000000 == 1 {
        # 0: MID is the pick
        print (reg & 0x7FFFFFF) + ((reg / 0x10000000 & 0x7FFFFFF) - (reg & 0x7FFFFFF)) / 2
    } else if reg / 0x100000000000000 == 0 {
        # -1: too high, so HI = MID - 1
        reg = (reg & 0x7FFFFFF)
            + ((reg & 0x7FFFFFF) + ((reg / 0x10000000 & 0x7FFFFFF) - (reg & 0x7FFFFFF)) / 2 - 1) * 0x10000000
        invoke ask
    } else {
        # 1: too low, so LO = MID + 1
        reg = (reg / 0x10000000 & 0x7FFFFFF) * 0x10000000
            + (reg & 0x7FFFFFF) + ((reg / 0x10000000 & 0x7FFFFFF) - (reg & 0x7FFFFFF)) / 2 + 1
        invoke ask
    }
}

ask {
    send "node://picker/" .. (reg & 0x7FFFFFF) + ((reg / 0x10000000 & 0x7FFFFFF) - (reg & 0x7FFFFFF)) / 2
}
```

`picker.echo`:

```
# reg (bits):  0-26 PICK   27-31 GUESSES   32- the guess, while it's handled
on_start {
    reg = recv
}

on_message {
    reg = recv * 0x100000000 + reg + 0x8000000
    if reg / 0x100000000 > (reg & 0x7FFFFFF) {
        send "node://guesser/-1"
    } else if reg / 0x100000000 < (reg & 0x7FFFFFF) {
        send "node://guesser/1"
    } else {
        send "node://guesser/0"
        print reg / 0x8000000 & 0x1F
    }
    reg = reg & 0xFFFFFFFF
}
```

### Complexity Analysis

- Messages: two per guess, and at most `⌈log₂(n + 1)⌉` guesses. That's 27 for
  `n = 10^8`.
- Space: two numbers per node.

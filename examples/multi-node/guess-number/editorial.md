## Approach: Binary search across two nodes

### Intuition

Each player holds half of the problem. The guesser knows the range, and
only the picker knows the answer. So this is binary search, with every
comparison a round trip between the two nodes.

There's only ever one message in flight, so ordering can't go wrong.
The puzzle is fitting each side's state into one register:

- **guesser** keeps `LO` and `HI`. `MID` is never stored, because it's
  always `LO + (HI - LO) / 2` and can be recomputed. The picker's reply
  is merged on top of the register long enough to branch on it. Replies
  are -1, 0 or 1, so they're stored as `reply + 1` to stay non-negative.
- **picker** keeps `pick` and a count of guesses. Each guess is merged
  on top so it can be compared with `pick` twice.

### Implementation

`guesser.echo`:

```
# reg (bits):  0-26 LO   28-54 HI   56- reply + 1
on_start {
    reg = 1 + recv * 0x10000000
    invoke ask
}

on_message {
    reg = (recv + 1) * 0x100000000000000 + reg
    if reg / 0x100000000000000 == 1 {
        print (reg & 0x7FFFFFF) + ((reg / 0x10000000 & 0x7FFFFFF) - (reg & 0x7FFFFFF)) / 2
    } else if reg / 0x100000000000000 == 0 {
        # too high: HI = MID - 1
        reg = (reg & 0x7FFFFFF)
            + ((reg & 0x7FFFFFF) + ((reg / 0x10000000 & 0x7FFFFFF) - (reg & 0x7FFFFFF)) / 2 - 1) * 0x10000000
        invoke ask
    } else {
        # too low: LO = MID + 1
        reg = (reg / 0x10000000 & 0x7FFFFFF) * 0x10000000
            + (reg & 0x7FFFFFF) + ((reg / 0x10000000 & 0x7FFFFFF) - (reg & 0x7FFFFFF)) / 2 + 1
        invoke ask
    }
}

ask {
    send "node://picker/?n=" .. (reg & 0x7FFFFFF) + ((reg / 0x10000000 & 0x7FFFFFF) - (reg & 0x7FFFFFF)) / 2
}
```

`picker.echo`:

```
# reg (bits):  0-26 PICK   27-31 GUESSES   32- the guess
on_start {
    reg = recv
}

on_message {
    reg = recv * 0x100000000 + reg + 0x8000000
    if reg / 0x100000000 > (reg & 0x7FFFFFF) {
        send "node://guesser/?n=-1"
    } else if reg / 0x100000000 < (reg & 0x7FFFFFF) {
        send "node://guesser/?n=1"
    } else {
        send "node://guesser/?n=0"
        print reg / 0x8000000 & 0x1F
    }
    reg = reg & 0xFFFFFFFF
}
```

### Complexity Analysis

- Messages: two per guess, and at most `⌈log₂(n + 1)⌉` guesses. That's
  27 for `n = 10^8`.
- Space: two numbers per node.

## Approach: Ripple the carry

### Intuition

Place `i` can't know its digit of the sum until it knows the carry from
place `i - 1`. So `d0` adds its two digits, prints the ones digit and
sends the carry to `d1`. `d1` waits for that, prints, and sends its own
carry on, and so on. This is a ripple-carry adder, with nodes as the
full adders.

There's only ever one carry in flight, so delivery order can't hurt.
Two details remain:

- **Digits and carries look alike.** A node's own digits are always first
  in its queue, but a node with no digits gets the carry first. So send
  the carry as `0x10 + carry`, which can't be a digit.
- **Where the number ends.** A node with no digits of its own is past the
  end of both numbers. If the carry it gets is 1, that's the last digit
  of the sum, so print `1`. If it's 0, print nothing, so the output has
  no leading zeros.

### Implementation

A middle place, `d1.echo`. The register is `SEEN * 0x100 + SUM`, with
the message merged on top while it's handled:

```
on_message {
    reg = recv * 0x10000 + reg
    if reg / 0x10000 < 0x10 {
        # a digit
        reg = (reg & 0xFFFF) + reg / 0x10000 + 0x100
    } else {
        # the carry
        reg = (reg & 0xFFFF) + reg / 0x10000 - 0x10
        if reg / 0x100 == 2 {
            print (reg & 0xFF) - (reg & 0xFF) / 10 * 10
            send "node://d2/?n=" .. 0x10 + (reg & 0xFF) / 10
        } else if reg == 1 {
            print 1
        }
    }
}
```

Mind the precedence: `&` binds more loosely than `+` and `-`, so
`reg & 0xFF - 1` means `reg & 0xFE`. Parenthesise every field read.

`d0` has no carry in and prints once both digits are in. `d4` only ever
receives the carry out of `d3`. Both are in `solution/`.

### Complexity Analysis

- Messages: one carry per place, at most `4`.
- Time: the carry passes through the places one after another, so the
  last digit waits for every hop before it. A carry-lookahead adder
  avoids that.

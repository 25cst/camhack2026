## Approach: A stack packed into the register

### Intuition

The usual solution keeps a stack of open brackets. Every opener is pushed, and
every closer must match the opener on top, which is then popped. The string is
valid if nothing ever mismatched and the stack is empty at the end.

There are only three kinds of opener, so each stack entry fits in 2 bits:
`(` is `1`, `[` is `2` and `{` is `3`. The stack is a base-4 number with a
`1` bit above the entries as a marker:

```
empty stack          reg = 1
push code c          reg = reg << 2 | c
top of the stack     reg & 3
pop                  reg >> 2
```

The stack is empty exactly when `reg == 1`. A mismatch sets `reg = 0`, which no
push or pop can turn back into `1`, so the string stays invalid. Popping the
empty stack shifts the marker out and gives `0` too, so a closer with no opener
needs no special case.

Each character is needed several times, but `recv` can only be read once. So it
is parked in bits 56 to 62, above the stack, for the rest of the handler. The
stack then has 56 bits, which is room for the marker and 27 entries, so
`s.length <= 20` fits easily.

### Algorithm

1. In `on_start`, set `reg = 1`, the empty stack.
2. For each message, move it to bits 56 and up: `reg = recv << 56 | reg`.
3. If the character is `0`, print `true` if `reg == 1` and `false` otherwise.
4. If `reg` is already `0`, keep it at `0`, which also clears the character.
5. For an opener, push its code.
6. For a closer, work out the code it must match. Pop if the code is on top,
   otherwise set `reg = 0`.

### Implementation

```
on_start {
    reg = 1
}

on_message {
    reg = recv << 56 | reg
    if reg >> 56 == 0 {
        if reg == 1 {
            print "true"
        } else {
            print "false"
        }
    } else if (reg & 0xFFFFFFFFFFFFFF) == 0 {
        reg = 0
    } else if reg >> 56 == 40 {
        reg = (reg & 0xFFFFFFFFFFFFFF) << 2 | 1
    } else if reg >> 56 == 91 {
        reg = (reg & 0xFFFFFFFFFFFFFF) << 2 | 2
    } else if reg >> 56 == 123 {
        reg = (reg & 0xFFFFFFFFFFFFFF) << 2 | 3
    } else if (reg & 3) == (reg >> 56 == 41) + (reg >> 56 == 93) * 2 + (reg >> 56 == 125) * 3 {
        reg = (reg & 0xFFFFFFFFFFFFFF) >> 2
    } else {
        reg = 0
    }
}
```

Comparisons evaluate to `1` or `0`, so the right-hand side of the last test is
the code of the opener the closer needs. `&` binds more loosely than `==`, so
`reg & 3` needs its parentheses.

### Complexity Analysis

- Time complexity: `O(n)`, one handler per character.
- Space complexity: `O(1)`, the whole stack lives in the register.

## Approach: Split the stack by depth

### Intuition

The usual solution keeps a stack of open brackets. Every opener is pushed, and
every closer must match the opener on top, which is then popped.

The stack is too big for a register, but it can be split by depth: `node-0`
stores the entries at depths 1 to 20, `node-1` those at depths 21 to 40, and
so on. 100 levels take five nodes.

Every node gets the whole input, so every node knows the current depth: an
opener adds one and a closer takes one away. When an opener is pushed, only the
node that owns the new depth stores it. When a closer arrives, only the node
that owns the top of the stack can check it, and every other node just lowers
the depth.

So no node needs to message another while the string is read. At the end, each
node reports whether it found a mismatch, and `node-0` prints the answer. The
checks that need only the depth (closing with nothing open, deeper than 100,
something still open at the end) can be done by any node.

### Algorithm

1. The register holds this node's 20 entries in bits 0-39, 2 bits each (`(` is
   `1`, `[` is `2`, `{` is `3`), the depth `D` in bits 40-47 and a `DEAD` flag
   in bit 48. Each character goes into bits 56 and up.
2. Opener: if `D == 100` the string can't be valid. If `D / 20` is this node's
   number, store the code at entry `D - 20k`. Then increase `D`.
3. Closer: if `D == 0` the string is invalid. If `(D - 1) / 20` is this node's
   number, check that entry `D - 1 - 20k` matches. Then decrease `D`.
4. At the `0`, `node-1` to `node-4` send `-1` (all fine) or `-2` (mismatch) to
   `node-0`. `node-0` is also dead if `D != 0`, and prints when all four reports
   are in.

### Implementation

`node-0.echo`

```
# This node stores the stack entries at depths 1 to 20.
# reg: those entries, 2 bits each, in bits 0-39 (depth 1 lowest), the
# current depth in bits 40-47, DEAD in bit 48 (this node saw the string fail),
# and the new character in bits 56 and up.
# Codes: ( = 1, [ = 2, { = 3.
on_message {
    reg = recv << 56 | reg
    if reg < 0 {
        # a report from another node: -1 if it is happy, -2 if it found a mismatch
        reg = (reg & 0xFFFFFFFFFFFFFF | (reg >>> 56 == -2) << 48) + (1 << 49)
        if reg >> 49 == 4 {
            if reg >> 48 & 1 {
                print "false"
            } else {
                print "true"
            }
        }
    } else if reg >> 56 == 0 {
        # end of the string: anything still open makes it invalid
        reg = reg | ((reg >> 40 & 0xFF) != 0) << 48
    } else if reg >> 48 & 1 {
        reg = reg & 0xFFFFFFFFFFFFFF
    } else if (reg >> 56 == 40) | (reg >> 56 == 91) | (reg >> 56 == 123) {
        invoke push
    } else {
        invoke pop
    }
}

push {
    if (reg >> 40 & 0xFF) == 100 {
        # deeper than 100 can't be closed in 200 characters
        reg = reg & 0xFFFFFFFFFFFFFF | 1 << 48
    } else if (reg >> 40 & 0xFF) / 20 == 0 {
        reg = (reg & 0xFFFFFFFFFFFFFF & ~(3 << ((reg >> 40 & 0xFF) * 2))
            | ((reg >> 56 == 40) + (reg >> 56 == 91) * 2 + (reg >> 56 == 123) * 3) << ((reg >> 40 & 0xFF) * 2))
            + (1 << 40)
    } else {
        reg = (reg & 0xFFFFFFFFFFFFFF) + (1 << 40)
    }
}

pop {
    if (reg >> 40 & 0xFF) == 0 {
        # nothing to close
        reg = reg & 0xFFFFFFFFFFFFFF | 1 << 48
    } else if ((reg >> 40 & 0xFF) - 1) / 20 != 0 {
        reg = (reg & 0xFFFFFFFFFFFFFF) - (1 << 40)
    } else if (reg >> (((reg >> 40 & 0xFF) - 1) * 2) & 3)
            == (reg >> 56 == 41) + (reg >> 56 == 93) * 2 + (reg >> 56 == 125) * 3 {
        reg = (reg & 0xFFFFFFFFFFFFFF) - (1 << 40)
    } else {
        reg = reg & 0xFFFFFFFFFFFFFF | 1 << 48
    }
}
```

`node-1.echo` (`node-2` to `node-4` follow the same pattern, with only the
node number and the depths changed)

```
# This node stores the stack entries at depths 21 to 40.
# reg: those entries, 2 bits each, in bits 0-39 (depth 21 lowest), the
# current depth in bits 40-47, DEAD in bit 48 (this node saw the string fail),
# and the new character in bits 56 and up.
# Codes: ( = 1, [ = 2, { = 3.
on_message {
    reg = recv << 56 | reg
    if reg >> 56 == 0 {
        # end of the string: tell node-0 whether we found a mismatch
        send "node://node-0/" .. -1 - (reg >> 48 & 1)
    } else if reg >> 48 & 1 {
        reg = reg & 0xFFFFFFFFFFFFFF
    } else if (reg >> 56 == 40) | (reg >> 56 == 91) | (reg >> 56 == 123) {
        invoke push
    } else {
        invoke pop
    }
}

push {
    if (reg >> 40 & 0xFF) == 100 {
        # deeper than 100 can't be closed in 200 characters
        reg = reg & 0xFFFFFFFFFFFFFF | 1 << 48
    } else if (reg >> 40 & 0xFF) / 20 == 1 {
        reg = (reg & 0xFFFFFFFFFFFFFF & ~(3 << (((reg >> 40 & 0xFF) - 20) * 2))
            | ((reg >> 56 == 40) + (reg >> 56 == 91) * 2 + (reg >> 56 == 123) * 3) << (((reg >> 40 & 0xFF) - 20) * 2))
            + (1 << 40)
    } else {
        reg = (reg & 0xFFFFFFFFFFFFFF) + (1 << 40)
    }
}

pop {
    if (reg >> 40 & 0xFF) == 0 {
        # nothing to close
        reg = reg & 0xFFFFFFFFFFFFFF | 1 << 48
    } else if ((reg >> 40 & 0xFF) - 1) / 20 != 1 {
        reg = (reg & 0xFFFFFFFFFFFFFF) - (1 << 40)
    } else if (reg >> (((reg >> 40 & 0xFF) - 21) * 2) & 3)
            == (reg >> 56 == 41) + (reg >> 56 == 93) * 2 + (reg >> 56 == 125) * 3 {
        reg = (reg & 0xFFFFFFFFFFFFFF) - (1 << 40)
    } else {
        reg = reg & 0xFFFFFFFFFFFFFF | 1 << 48
    }
}
```

### Complexity Analysis

- Time complexity: `O(n)`, each node handles each character once.
- Space complexity: `O(n)`: 2 bits per level, in `n / 40` nodes.

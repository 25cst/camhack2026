## Approach: Split the set between nodes

### Intuition

A set of the values seen so far needs one bit per possible value: 128 bits.
Split it between four nodes, each one owning 32 values: `node-0` owns `0` to
`31`, `node-1` owns `32` to `63`, and so on. Every node gets the whole input,
so each one simply ignores the values it doesn't own.

A duplicate is always seen by the node that owns its value, so the answer is
`true` if any node found one. At the end, every node reports to `node-0`, which
prints the answer once all three reports are in.

### Algorithm

1. Each message goes into bits 40 and up: `reg = recv << 40 | reg`. For a value
   `v`, `reg >> 45` is `v / 32`, the node that owns it, and `reg >> 40 & 31` is
   its bit in that node's set.
2. If this node owns `v`, copy bit `v % 32` into the duplicate flag (bit 32) if
   it is already set, then set it.
3. At the `-1`, `node-1` to `node-3` send `-2` (no duplicate) or `-3`
   (duplicate) to `node-0`.
4. `node-0` keeps its own flag, counts the reports in bits 33-34, and prints
   when it has three.

### Implementation

`node-0.echo`

```
# This node owns the values 0 to 31.
# reg: bit v % 32 is set once v has been seen, bit 32 once some value has
# been seen twice, and the new message goes in bits 40 and up.
on_message {
    reg = recv << 40 | reg
    if reg < 0 {
        # -1 ends the input; -2 or -3 is a report from another node
        if reg >>> 40 == -1 {
            reg = reg & 0x100000000
        } else {
            reg = (reg & 0xFFFFFFFFFF | (reg >>> 40 == -3) << 32) + (1 << 33)
            if reg >> 33 == 3 {
                if reg >> 32 & 1 {
                    print "true"
                } else {
                    print "false"
                }
            }
        }
    } else if reg >> 45 != 0 {
        reg = reg & 0x1FFFFFFFF
    } else {
        reg = reg & 0x1FFFFFFFF | (reg >> (reg >> 40 & 31) & 1) << 32 | 1 << (reg >> 40 & 31)
    }
}
```

`node-1.echo` (`node-2` and `node-3` follow the same pattern, with only the
node number changed)

```
# This node owns the values 32 to 63.
# reg: bit v % 32 is set once v has been seen, bit 32 once some value has
# been seen twice, and the new message goes in bits 40 and up.
on_message {
    reg = recv << 40 | reg
    if reg < 0 {
        # end of input: report -2 (no duplicate here) or -3 (duplicate)
        send "node://node-0/" .. -2 - (reg >> 32 & 1)
    } else if reg >> 45 != 1 {
        reg = reg & 0x1FFFFFFFF
    } else {
        reg = reg & 0x1FFFFFFFF | (reg >> (reg >> 40 & 31) & 1) << 32 | 1 << (reg >> 40 & 31)
    }
}
```

### Complexity Analysis

- Time complexity: `O(n)`, each node handles each message once.
- Space complexity: `O(1)`, 4 nodes with one register each.

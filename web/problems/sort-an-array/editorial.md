## Approach: A pipeline of nodes

### Intuition

Chain one node per value: `node-0`, `node-1`, … `node-7`. Each node keeps the
smallest value it has been given and passes every other value down the chain.
`node-0` reads the input itself, and every later node gets its values from the
one before it.

`node-0` sees every value, so it ends up with the smallest. `node-1` sees all
but that one, so it ends up with the second smallest, and so on. It doesn't
matter in which order the values arrive: each node still keeps the smallest of
the same set of values.

Printing in order needs turns again. `node-0` prints when the input ends, then
tells `node-1` it is its turn. But values sent along the chain can arrive after
that message, so a node also has to know how many values to wait for. Every
node gets the input too, so each one counts its length `n`. `node-k` receives
exactly `n - k` values.

### Algorithm

1. Each message goes into bits 40 and up. Values passed along the chain are
   negated, so a later node can tell them apart from its copy of the input. The
   turn message is `-2097152`, below any negated value.
2. `node-0`, for each input value: keep it if it is smaller than the one held,
   and send the other one to `node-1` as `-v`. At the `0`, print and pass the
   turn on.
3. `node-k`, for each input value: count it (`N`). For each negated value: count
   it (`GOT`) and keep or pass it on like `node-0`. For the turn message: set
   `TURN`.
4. When `TURN` is set and `GOT == N - k`, print. Pass the turn on only if
   `N > k + 1`, so someone after this node holds a value.

### Implementation

`node-0.echo`

```
# The head of the pipeline: keeps the smallest value, passes the rest on.
# reg: HELD in bits 0-19 (0 = nothing yet), N in bits 20-23 (values read),
# the new message in bits 40 and up.
on_message {
    reg = recv << 40 | reg
    if reg >> 40 == 0 {
        print reg & 0xFFFFF
        if (reg >> 20 & 0xF) > 1 {
            send "node://node-1/-2097152"
        }
    } else if (reg & 0xFFFFF) == 0 {
        reg = (reg & 0xFFFFFF) + (1 << 20) | reg >> 40
    } else if reg >> 40 < (reg & 0xFFFFF) {
        send "node://node-1/" .. 0 - (reg & 0xFFFFF)
        reg = (reg & 0xF00000) + (1 << 20) | reg >> 40
    } else {
        send "node://node-1/" .. 0 - (reg >> 40)
        reg = (reg & 0xFFFFFF) + (1 << 20)
    }
}
```

`node-1.echo` (`node-2` to `node-7` follow the same pattern, with only the
node numbers changed)

```
# Cell 1: keeps the smallest value node-0 passes on, passes the rest on.
# Values arrive negated (-v), and -2097152 means "your turn to print".
# reg: HELD in bits 0-19 (0 = nothing yet), N in bits 20-23 (the input's
# length), GOT in bits 24-27 (values received), TURN in bit 28, and the new
# message in bits 40 and up.
on_message {
    reg = recv << 40 | reg
    if reg >> 40 == 0 {
        reg = reg & 0x1FFFFFFF
    } else if reg > 0 {
        reg = (reg & 0x1FFFFFFF) + (1 << 20)
    } else if reg >>> 40 == -2097152 {
        reg = reg & 0x1FFFFFFF | 1 << 28
        invoke check
    } else if (reg & 0xFFFFF) == 0 {
        reg = (reg & 0x1FFFFFFF) + (1 << 24) | 0 - (reg >>> 40)
        invoke check
    } else if 0 - (reg >>> 40) < (reg & 0xFFFFF) {
        send "node://node-2/" .. 0 - (reg & 0xFFFFF)
        reg = (reg & 0x1FF00000) + (1 << 24) | 0 - (reg >>> 40)
        invoke check
    } else {
        send "node://node-2/" .. reg >>> 40
        reg = (reg & 0x1FFFFFFF) + (1 << 24)
        invoke check
    }
}

# Print once it's our turn and all N - 1 of our values have arrived.
check {
    if (reg >> 28) & ((reg >> 24 & 0xF) + 1 == (reg >> 20 & 0xF)) {
        print reg & 0xFFFFF
        if (reg >> 20 & 0xF) > 2 {
            send "node://node-2/-2097152"
        }
        reg = reg & 0xFFFFFFF
    }
}
```

### Complexity Analysis

- Time complexity: `O(n^2)` messages: each value travels down the chain until
  it finds its place.
- Space complexity: `O(n)`, one node per value.

## Approach: Chang–Roberts

### Intuition

Every node starts by sending its own ID clockwise. When a node receives an
ID:

- **Bigger than mine:** pass it on. It might be the leader.
- **Smaller than mine:** drop it. It can't be the leader, because I'm bigger.
- **My own:** it went all the way round without meeting anything bigger, so
  I'm the leader.

Only the largest ID survives a full lap. Example 1, with the leader `5` on
`n3`:

```mermaid
flowchart LR
    n0(("n0: 3")) --> n1(("n1: 1"))
    n1 --> n2(("n2: 4"))
    n2 --> n3(("n3: 5"))
    n3 --> n4(("n4: 2"))
    n4 --> n0
```

- `1` is dropped at once by `n2` (`4 > 1`).
- `3` gets past `n1`, then `n2` drops it.
- `4` reaches `n3`, which drops it.
- `2` reaches `n0`, which drops it.
- `5` gets past everyone and comes back to `n3`, so `n3` is the leader.

The leader then sends a second kind of message, `0x1000 + ID`, round the ring.
Every node prints it and passes it on, until it gets back to the leader, which
prints it and stops.

### Why the order doesn't matter

An announcement can overtake candidates that are still on their way. That's
fine: those candidates are all smaller than the leader's ID, so they get
dropped, by the leader at the latest. Each node prints exactly once, when the
announcement reaches it.

### Implementation

`n0.echo`. The other nodes are the same apart from the node they send to:

```
# messages:  ID            a candidate (1..1000)
#            0x1000 + ID   "ID is the leader"
#
# reg = MYID, with the message on top while it's handled
on_start {
    reg = recv
    send "node://n1/" .. reg
}

on_message {
    reg = recv * 0x10000 + reg
    if reg / 0x10000 >= 0x1000 {
        print reg / 0x10000 - 0x1000
        # pass the news on, unless it's my own announcement coming home
        if reg / 0x10000 - 0x1000 != (reg & 0xFFF) {
            send "node://n1/" .. reg / 0x10000
        }
    } else if reg / 0x10000 > (reg & 0xFFF) {
        send "node://n1/" .. reg / 0x10000
    } else if reg / 0x10000 == (reg & 0xFFF) {
        send "node://n1/" .. 0x1000 + (reg & 0xFFF)
    }
    reg = reg & 0xFFFF
}
```

### Complexity Analysis

- Messages: `n` for the announcement, plus the candidates. In the worst case
  the IDs decrease clockwise (Example 2). Then the `k`-th largest travels
  `n - k + 1` hops before it's dropped, which is `O(n²)` in all (20 here). On
  average it's `O(n log n)`.
- The follow-up: Hirschberg–Sinclair (which sends both ways) and Peterson's
  algorithm (one way) are `O(n log n)` even in the worst case.

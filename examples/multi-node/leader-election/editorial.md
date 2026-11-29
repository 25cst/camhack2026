## Approach: Chang–Roberts

### Intuition

Every node starts by sending its own ID clockwise. When a node receives
an ID:

- **Bigger than mine:** pass it on. It might be the leader.
- **Smaller than mine:** drop it. It can't be the leader, because I'm
  bigger.
- **My own:** it went all the way round without meeting anything
  bigger, so I'm the leader.

Only the largest ID survives a full lap. The leader then sends a second
kind of message, `0x1000 + ID`, round the ring. Every node prints it and
passes it on, until it gets back to the leader, who prints it and stops.

Delivery order doesn't matter. An announcement can overtake candidates
still in flight, but those are all smaller than the leader's ID, and
they're dropped by the leader at the latest. Each node prints exactly
once, when the announcement reaches it.

### Implementation

`n0.echo` (the others differ only in where they send):

```
on_start {
    reg = recv
    send "node://n1/?n=" .. reg
}

on_message {
    reg = recv * 0x10000 + reg
    if reg / 0x10000 >= 0x1000 {
        print reg / 0x10000 - 0x1000
        # pass the news on, unless it's my own announcement coming home
        if reg / 0x10000 - 0x1000 != (reg & 0xFFF) {
            send "node://n1/?n=" .. reg / 0x10000
        }
    } else if reg / 0x10000 > (reg & 0xFFF) {
        send "node://n1/?n=" .. reg / 0x10000
    } else if reg / 0x10000 == (reg & 0xFFF) {
        send "node://n1/?n=" .. 0x1000 + (reg & 0xFFF)
    }
    reg = reg & 0xFFFF
}
```

### Complexity Analysis

- Messages: `n` for the announcement, plus candidates. In the worst
  case, when IDs decrease clockwise (Example 2), the `k`-th largest
  travels `n - k + 1` hops before it's dropped, for `O(n²)` in all (20 here).
  On average it's `O(n log n)`.
- Hirschberg–Sinclair (it needs to send both ways) and Peterson's
  algorithm (one way) are `O(n log n)` in the worst case.

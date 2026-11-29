## Approach: Sleep sort, backwards

### Intuition

[Sleep sort](/problems/sleep-sort) brings the smallest number back first. To
bring the **largest** back first, flip the delay: `v` sleeps `(50 - v) * 10`
ms. Then the numbers come back in descending order, and the `k`-th one to come
back is the answer. The register never holds a number from `nums`, only `k`
and a count of replies.

```mermaid
sequenceDiagram
    participant P as node-0 (k = 2)
    participant E as echo server
    P->>E: 3, 2, 1, 5, 6, 4
    E-->>P: 6 (after 440 ms)
    Note over P: 1st
    E-->>P: 5 (after 450 ms)
    Note over P: 2nd: print 5
    E-->>P: 4, 3, 2, 1
    Note over P: too late, ignored
```

### Details

- **Which message is `k`?** The register starts at `0`, and `k >= 1`, so the
  first message is the one that finds `reg == 0`.
- **Negative numbers.** The message is put above the counters with
  `recv * 0x100000000 + reg`, but a negative number there would borrow from
  the bits below it. So we add `100` first: inputs are stored as `v + 100`
  (`50..150`).
- **Inputs or replies?** Replies are `v + 1000`, stored as `v + 1100`. Anything
  stored `>= 1000` is a reply.
- **Duplicates** sleep the same time and come back together, so they count
  once each, as they should.

### Implementation

```
# reg (bits):  0-7 K   8-15 BACK   32- the message, + 100 so it's never negative
on_message {
    if reg == 0 {
        # the first message is k
        reg = recv
    } else {
        reg = (recv + 100) * 0x100000000 + reg
        if reg / 0x100000000 < 1000 {
            # an input v: the bigger it is, the sooner it comes back
            send "https://" .. (150 - reg / 0x100000000) * 10 .. ".echo-server.siri.ws/" .. reg / 0x100000000 + 900
        } else {
            reg = reg + 0x100
            if (reg / 0x100 & 0xFF) == (reg & 0xFF) {
                print reg / 0x100000000 - 1100
            }
        }
        reg = reg & 0xFFFFFFFF
    }
}
```

### Complexity Analysis

- Time: at most about 1 s of waiting, set by the range of values rather than
  how many there are. Compare quickselect, `O(n)` on average.
- Messages: `2n`.
- Space: `O(1)`: `k` and one counter.

## Approach: Sleep sort, and count who's in place

### Intuition

In sorted order, the numbers are `0, 1, 2, ...` up to the gap, and after the
gap every number is one more than its position:

| position | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| sorted   | 0 | 1 | 2 | **4** | **5** |
| in place | yes | yes | yes | no | no |

The numbers in their own place are exactly those below the missing one. So
**the missing number is how many numbers are in their place**. That works even
when the missing number is `n`, because then all of them are in place.

[Sleep sort](/problems/sleep-sort) gives us the numbers in order: the `i`-th
reply (counting from 0) is in place if it's `i`. So we count:

- `INPUTS`: how many numbers there are,
- `BACK`: how many have come back,
- `IN_PLACE`: how many came back in their own position.

When the last one is back (`BACK == INPUTS`), `IN_PLACE` is the answer.

### Knowing `n` in time

We only know `n` once every input has been read. That's fine: the inputs are in
the queue before the program starts, and a reply is only added to the queue
when it comes back from the server. Messages leave the queue in order, so
every input has been read before the first reply.

### Packing the register

Three counters below 256 fit side by side in the register, with the message on
top while it's handled:

```mermaid
flowchart LR
    M["bits 32+<br/>message"] --- IP["bits 16-23<br/>IN_PLACE"] --- B["bits 8-15<br/>BACK"] --- I["bits 0-7<br/>INPUTS"]
```

`reg / 0x100 & 0xFF` reads `BACK`, and adding `0x100` increments it. A
comparison is `1` or `0`, so `(v == BACK) * 0x10000` adds 1 to `IN_PLACE` only
when the number is in place, with no `if` needed.

### Implementation

```
# reg (bits):  0-7 INPUTS   8-15 BACK   16-23 IN_PLACE   32- the message
on_message {
    reg = recv * 0x100000000 + reg
    if reg / 0x100000000 < 1000 {
        # an input: sleep on it, and count it
        send "https://" .. reg / 0x100000000 * 10 .. ".echo-server.siri.ws/" .. reg / 0x100000000 + 1000
        reg = (reg & 0xFFFFFFFF) + 1
    } else {
        # back from sleeping: BACK + 1, and IN_PLACE + 1 if it's in its place
        reg = (reg & 0xFFFFFFFF) + 0x100
            + (reg / 0x100000000 - 1000 == (reg / 0x100 & 0xFF)) * 0x10000
        if (reg / 0x100 & 0xFF) == (reg & 0xFF) {
            print reg / 0x10000 & 0xFF
        }
    }
}
```

### Complexity Analysis

- Time: about `10 * n` ms of waiting.
- Messages: `2n`.
- Space: `O(1)`: three counters in one register.

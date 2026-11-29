## Approach: Receive and send

### Intuition

`on_message` runs once for every message in the queue, so the program only has
to take the message with `RECV` and pass it straight to `SEND`.

### Algorithm

1. In `on_message`, evaluate `RECV` to take the next message off the queue.
2. `SEND` it to the judge.

### Implementation

```
on_message {
    SEND RECV
}
```

### Complexity Analysis

- Time complexity: `O(n)`, one `SEND` per message.
- Space complexity: `O(1)`, nothing is stored.

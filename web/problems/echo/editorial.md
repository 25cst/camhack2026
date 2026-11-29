## Approach: Receive and print

### Intuition

`on_message` runs once for every message in the queue, so the program only has
to take the message with `RECV` and pass it straight to `PRINT`.

### Algorithm

1. In `on_message`, evaluate `RECV` to take the next message off the queue.
2. `PRINT` it.

### Implementation

```
on_message {
    PRINT RECV
}
```

### Complexity Analysis

- Time complexity: `O(n)`, one `PRINT` per message.
- Space complexity: `O(1)`, nothing is stored.

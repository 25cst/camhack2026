## Approach: Receive and print

### Intuition

`on_message` runs once for every message in the queue, so the program only has
to take the message with `recv` and pass it straight to `print`.

### Algorithm

1. In `on_message`, evaluate `recv` to take the next message off the queue.
2. `print` it.

### Implementation

```
on_message {
    print recv
}
```

### Complexity Analysis

- Time complexity: `O(n)`, one `print` per message.
- Space complexity: `O(1)`, nothing is stored.

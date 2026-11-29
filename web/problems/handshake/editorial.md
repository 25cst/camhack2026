## Approach: Swap and add

### Intuition

A node's input is in its queue before it starts, so `on_start` can `recv` it
straight away. Each node keeps its number in the register and sends a copy to
the other node.

```mermaid
sequenceDiagram
    participant A as a (x = 3)
    participant B as b (y = 4)
    A->>B: 3
    B->>A: 4
    Note over A: print 3 + 4
    Note over B: print 4 + 3
```

After that, the only message a node will ever get is the other node's number.
So `on_message` doesn't need to check what it got: it adds it to its own
number and prints the sum.

The node's own number can't get mixed up with the other one either. The input
is always first in the queue, and `on_start` has already taken it.

### Implementation

`a.echo`:

```
on_start {
    reg = recv
    send "node://b/" .. reg
}

on_message {
    print reg + recv
}
```

`b.echo` is the same, but sends to `node://a/`.

### Complexity Analysis

- Messages: `2`, one each way.
- Space: one number per node.

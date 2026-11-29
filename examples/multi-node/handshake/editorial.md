## Approach: Swap and add

### Intuition

Each node's own input is on its queue before it starts, so `on_start` can
`recv` it straight away. The node keeps it in the register and sends a
copy to the other node. The only other message it will ever get is the
other node's number, so `on_message` adds the two and prints.

There's no need to tell your own number apart from the other node's:
the input is always first in the queue, and `on_start` has already taken
it.

### Implementation

`a.echo` (`b.echo` is the same, sending to `a`):

```
on_start {
    reg = recv
    send "node://b/?n=" .. reg
}

on_message {
    print reg + recv
}
```

### Complexity Analysis

- Messages: `2`, one each way.
- Space: one number per node.

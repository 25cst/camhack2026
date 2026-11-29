## Approach: Let the network sort

### Intuition

Sorting needs memory, and we have one register. But a request that is still
waiting on the echo server is memory too: the server holds the value and gives
it back later.

So we **sleep sort**. Every number `v` asks the server to wait `v * 10` ms. The
smallest number comes back first, then the next, and so on. The replies arrive
already sorted, and printing each one as it arrives is the whole answer.

```mermaid
sequenceDiagram
    participant P as node-0
    participant E as echo server
    P->>E: 3 (wait 30 ms)
    P->>E: 1 (wait 10 ms)
    P->>E: 2 (wait 20 ms)
    E-->>P: 1 after 10 ms
    Note over P: print 1
    E-->>P: 2 after 20 ms
    Note over P: print 2
    E-->>P: 3 after 30 ms
    Note over P: print 3
```

The program has to tell the inputs apart from the replies, because both arrive
in the same queue. Inputs are at most `100`, so we ask the server to echo
`v + 1000`. Anything `>= 1000` is a reply.

### Why 10 ms?

Replies don't come back exactly on time. On the simulated network each one is
up to 5 ms late. With 10 ms per unit, numbers that differ by one still come
back in the right order. Equal numbers can come back either way round, but
nobody can tell them apart in the output.

On the real network, latency varies by more than that, so a bigger unit is
safer, at the cost of a slower program.

### Algorithm

1. `reg = recv`.
2. If `reg >= 1000`, it's a reply: `print reg - 1000`.
3. Otherwise it's an input: `send` it to the echo server with a delay of
   `reg * 10` ms and a value of `reg + 1000`.

### Implementation

```
on_message {
    reg = recv
    if reg >= 1000 {
        print reg - 1000
    } else {
        send "https://" .. reg * 10 .. ".echo-server.siri.ws/" .. reg + 1000
    }
}
```

### Complexity Analysis

- Time: `O(max(messages))` of waiting, about `10 * max` ms, however many
  numbers there are.
- Messages: `2n`, one request and one reply per number.
- Space: `O(1)` in the program. The network holds the list.

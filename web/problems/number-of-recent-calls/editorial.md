## Approach: Every call schedules its own expiry

### Intuition

The usual solution keeps a queue of recent call times and drops the old ones
from the front. That queue can hold 21 times, which doesn't fit in one
register.

Turn it around. When a call happens, we already know when it will **leave** the
window: just after `t + 20`. So each call sends itself a reminder, timed to
arrive then, saying "I've expired". The register is a single counter: `+1` for
every call, `-1` for every reminder. The network holds the window.

For that to work, the calls have to happen in time order too. So each input
`t` is turned into two pings, with one time unit being 20 ms:

| message | sleeps | meaning |
|---|---|---|
| `1001` | `20t` ms | the call happens: count it and print |
| `1002` | `20(t + 20) + 10` ms | the call leaves the window: uncount it |

```mermaid
sequenceDiagram
    participant P as node-0
    participant E as echo server
    Note over P: inputs 1, 10, 21, 22
    P->>E: 8 pings
    E-->>P: call t=1 (20 ms)
    Note over P: count 1
    E-->>P: call t=10 (200 ms)
    Note over P: count 2
    E-->>P: call t=21 (420 ms)
    Note over P: count 3
    E-->>P: t=1 expires (430 ms)
    Note over P: count 2
    E-->>P: call t=22 (440 ms)
    Note over P: count 3
```

### The edges of the window

The expiry is set half a unit after `t + 20` on purpose:

- A call at `t + 20` arrives at `20(t + 20)` ms, **before** the expiry, so it
  counts call `t`. The window is inclusive.
- A call at `t + 21` arrives at `20(t + 20) + 20` ms, **after** the expiry, so it
  doesn't.

That leaves 10 ms of slack on either side, more than the network's jitter of
up to 5 ms. Every ping is sent at the start, while the inputs are read, so
the jitter doesn't build up over several hops.

### Implementation

```
# reg (bits):  0-7 IN_WINDOW   8- the message
on_message {
    reg = recv * 0x100 + reg
    if reg / 0x100 == 1001 {
        reg = (reg & 0xFF) + 1
        print reg
    } else if reg / 0x100 == 1002 {
        reg = (reg & 0xFF) - 1
    } else {
        # input t: replay the call at time t, and expire it just after t + 20
        send "https://" .. reg / 0x100 * 20 .. ".echo-server.siri.ws/1001"
        send "https://" .. reg / 0x100 * 20 + 410 .. ".echo-server.siri.ws/1002"
        reg = reg & 0xFF
    }
}
```

### Complexity Analysis

- Time: the calls play out in real time, so about `20 * (max t + 20)` ms.
- Messages: `4n`, a call and an expiry per input, each a request and a reply.
- Space: `O(1)`: one counter, however many calls are in the window.

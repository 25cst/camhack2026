## Approach: The network is the event queue

### Intuition

The standard solution is a sweep: turn every trip into two events, "+n at
`from`" and "-n at `to`", sort the events by location, and add them up in
order. If the total ever goes over `capacity`, the answer is `false`.

We can't store the events, but we don't have to sort them either. Each event
sleeps on the echo server until the car "reaches" its location, so the events
come back in the order the car meets them. The register only has to be the
car: how many people are on board.

```mermaid
sequenceDiagram
    participant C as node-0 (the car)
    participant E as echo server
    Note over C: capacity 4, trips [2,1,5] [3,3,7]
    C->>E: +2 at km 1, -2 at km 5, +3 at km 3, -3 at km 7
    E-->>C: +2 (km 1)
    Note over C: load 2
    E-->>C: +3 (km 3)
    Note over C: load 5 > 4: print false
    E-->>C: -2 (km 5)
    E-->>C: -3 (km 7)
```

### Ties

At the same kilometre, people have to get off before others get on, or
Example 3 would wrongly say `false`. So a dropoff at `x` sleeps `20x` ms and a
pickup at `x` sleeps `20x + 10` ms: everyone leaving at `x` is back 10 ms
before anyone boards there. One kilometre is 20 ms, so events at different
kilometres never get mixed up.

### Knowing when you're done

`false` can be printed the moment the car is overloaded, and then nothing more
is printed. `true` needs every event back, so the program counts the inputs
after `capacity`. Every three inputs make one trip and two events, so the
answer is `true` once `INPUTS / 3 * 2` events are back.

### Implementation

```
# messages:  capacity, then numPassengers, from, to for each trip
#            1000 + num   pickup         2000 + num   dropoff
#
# reg (bits):  0-9 CAPACITY   10-15 INPUTS   16-22 NUM   23-28 EVENTS
#              29 DONE        32-43 LOAD     48- the message
on_message {
    if reg == 0 {
        reg = recv
    } else {
        reg = recv * 0x1000000000000 + reg
        if reg / 0x1000000000000 >= 1000 {
            invoke event
        } else {
            invoke input
        }
        reg = reg & 0xFFFFFFFFFFFF
    }
}

input {
    if (reg / 0x400 & 0x3F) % 3 == 0 {
        # numPassengers: keep it for the pickup and the dropoff
        reg = reg - (reg & 0x7F0000) + reg / 0x1000000000000 * 0x10000
    } else if (reg / 0x400 & 0x3F) % 3 == 1 {
        send "https://" .. reg / 0x1000000000000 * 20 + 10 .. ".echo-server.siri.ws/" .. 1000 + (reg / 0x10000 & 0x7F)
    } else {
        send "https://" .. reg / 0x1000000000000 * 20 .. ".echo-server.siri.ws/" .. 2000 + (reg / 0x10000 & 0x7F)
    }
    reg = reg + 0x400
}

event {
    if reg / 0x1000000000000 < 2000 {
        reg = reg + (reg / 0x1000000000000 - 1000) * 0x100000000
    } else {
        reg = reg - (reg / 0x1000000000000 - 2000) * 0x100000000
    }
    reg = reg + 0x800000
    if (reg & 0x20000000) == 0 {
        if (reg / 0x100000000 & 0xFFF) > (reg & 0x3FF) {
            print "false"
            reg = reg | 0x20000000
        } else if (reg / 0x800000 & 0x3F) == (reg / 0x400 & 0x3F) / 3 * 2 {
            # every event is back, and the car was never over capacity
            print "true"
        }
    }
}
```

### Complexity Analysis

- Time: about `20 * 50` ms, one kilometre per 20 ms.
- Messages: `4` per trip, two events, each a request and a reply.
- Space: `O(1)`. The usual solution needs an array of events or a
  difference array; here the network holds them.

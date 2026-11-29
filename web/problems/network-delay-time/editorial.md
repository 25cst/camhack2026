## Approach: Dijkstra, with the network as the priority queue

### Intuition

Dijkstra's algorithm takes nodes from a priority queue in order of distance.
The first time a node comes out, its distance is final.

Here every node only knows its own edges, and none of them can hold a priority
queue. But the echo server can. To send "you're reachable at distance `d + w`"
down an edge of weight `w`, a node sleeps `w * 10` ms on the echo server first,
then passes the message on. A message that went along a path of total weight
`D` arrives about `D * 10` ms after the start. **Messages reach each node in
order of distance**, as if they came out of Dijkstra's queue. This is called
*race logic*: the shortest path wins the race.

Example 1 (`k = 2`, every weight 1):

```mermaid
flowchart LR
    n2(("n2: 0")) -- 1 --> n1(("n1: 1"))
    n2 -- 1 --> n3(("n3: 1"))
    n3 -- 1 --> n4(("n4: 2"))
```

```mermaid
sequenceDiagram
    participant N2 as n2 (source)
    participant E as echo server
    participant N1 as n1
    participant N3 as n3
    participant N4 as n4
    N2->>E: to n1 at 1, to n3 at 1 (sleep 10 ms each)
    E-->>N2: to n1 at 1
    N2->>N1: 1
    E-->>N2: to n3 at 1
    N2->>N3: 1
    N3->>E: to n4 at 2 (sleep 10 ms)
    E-->>N3: to n4 at 2
    N3->>N4: 2
    Note over N1,N4: at 1000 ms: every node prints what it has
```

### Two fixes to the plain race

**1. Arriving first isn't quite proof.** Each hop can be up to 5 ms late, and
that adds up along a path. So a slightly longer path might win the race by a
few milliseconds. The message carries its distance, so a node can tell: if
something shorter turns up later, the node takes it and passes the news on
again. That's Bellman–Ford's relaxation, and it makes the answer right
whatever the timing. The race is still what keeps it cheap: almost always the
first message is already the shortest, and each node passes the news on
once.

**2. When to print, and `-1`.** A node can't tell "nothing has reached me yet"
from "nothing ever will". Only time can. When a node finishes reading its
input, it sets a **watchdog**: a ping that sleeps 1000 ms. The longest
possible path is `7 * 9 = 63` units, 630 ms plus jitter, so by the time the
watchdog goes off, every message that will ever arrive has arrived. The node
prints its distance, or `-1` if it never heard anything.

### The messages

| message | meaning |
|---|---|
| `D` (below `0x1000`) | another node: "you're reachable at distance `D`" |
| `0x1000 + TO * 0x100 + D` | my own ping, back from sleeping: pass `D` on to `TO` |
| `0x2000` | the watchdog: print |

Every node runs the same code. It never needs its own label, because the
messages it sends say who they're for.

### Implementation

The same file is used for `n1` to `n8`. The edges are packed 8 bits each, and
`relax` walks through them with an index `J`, reading edge `J` with shifts:
`reg >> (J * 8) & 0xF` is where it goes and `reg >> (J * 8 + 4) & 0xF` its
weight.

```
# reg (bits):  0-31  EDGES    edge j: to in bits 8j..8j+3, weight above it
#              32-34 COUNT    edges read so far
#              35    HALF     the next input is a weight
#              36    STARTED  37 RUNNING (input done)   38 SOURCE
#              40-47 BEST     0xFF until something reaches me
#              48-   the message, or relax's edge index J
on_message {
    reg = (recv << 48) + reg
    if (reg & 0x2000000000) == 0 {
        invoke input
    } else if (reg >> 48) == 0x2000 {
        if (reg >> 40 & 0xFF) == 0xFF {
            print -1
        } else {
            print reg >> 40 & 0xFF
        }
    } else if (reg >> 48) >= 0x1000 {
        send "node://n" .. (reg >> 56 & 0xF) .. "/" .. (reg >> 48 & 0xFF)
    } else if (reg >> 48) < (reg >> 40 & 0xFF) {
        # a shorter way here: BEST = D, and pass it on
        reg = (reg & 0xFFFFFFFFFFFF) - (reg & 0xFF0000000000) + (reg >> 48 << 40)
        invoke relax
    }
    reg = reg & 0xFFFFFFFFFFFF
}

input {
    if (reg & 0x1000000000) == 0 {
        # STARTED, and SOURCE if the first input is 1
        reg = reg + 0x1000000000 + (reg >> 48) * 0x4000000000
    } else if reg & 0x800000000 {
        # a weight: it finishes edge COUNT
        reg = reg + ((reg >> 48) << ((reg >> 32 & 7) * 8 + 4)) - 0x800000000 + 0x100000000
    } else if (reg >> 48) == 0 {
        # the end: RUNNING, BEST = none, and start the watchdog
        reg = reg + 0x2000000000 + 0xFF0000000000
        send "https://1000.echo-server.siri.ws/" .. 0x2000
        if reg & 0x4000000000 {
            reg = reg - 0xFF0000000000
            invoke relax
        }
    } else {
        # a target: it starts edge COUNT
        reg = reg + ((reg >> 48) << ((reg >> 32 & 7) * 8)) + 0x800000000
    }
}

# Send BEST + w down every edge, each sleeping w * 10 ms.
relax {
    reg = reg & 0xFFFFFFFFFFFF
    invoke relax_edge
}

relax_edge {
    if (reg >> 48) < (reg >> 32 & 7) {
        send "https://" .. (reg >> ((reg >> 48) * 8 + 4) & 0xF) * 10 .. ".echo-server.siri.ws/"
            .. 0x1000 + (reg >> ((reg >> 48) * 8) & 0xF) * 0x100 + (reg >> 40 & 0xFF) + (reg >> ((reg >> 48) * 8 + 4) & 0xF)
        reg = reg + 0x1000000000000
        invoke relax_edge
    }
}
```

`<<`, `>>` and `*` bind equally tightly and group from the left, so a shift by
a computed amount needs its own brackets: `reg >> ((reg >> 48) * 8)`, not
`reg >> (reg >> 48) * 8`.

### Complexity Analysis

- Messages: usually one relay (a ping and a `node://` send) per edge out of a
  reachable node, plus a watchdog per node. A late shorter path costs a few
  more.
- Time: always 1000 ms, set by the watchdog. Without it, nobody could ever be
  sure a node is unreachable.

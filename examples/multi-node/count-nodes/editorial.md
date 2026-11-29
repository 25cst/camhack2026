## Approach: The echo algorithm

### Intuition

Flooding the graph from `v0` reaches everyone, but nobody can tell when
the flood is over. The **echo algorithm** (Chang, 1982) fixes that by
building a spanning tree as it goes and adding up subtree sizes on the
way back.

1. `v0` sends **EXPLORE** to each of its neighbours.
2. The first EXPLORE a node receives makes its sender the node's
   **parent**. The node then sends EXPLORE to all its other neighbours.
3. A node answers its parent once it has **heard from every neighbour**.
   It sends an **ECHO** carrying the size of its subtree: 1 plus the
   sizes from its children's ECHOs.
4. When `v0` has heard from every neighbour, `n` is 1 plus everything
   that echoed back. It prints `n` and floods a **RESULT**, which every
   node prints the first time it arrives and passes on.

Why "heard from every neighbour" is the right moment: every node gets
**exactly one** message from each neighbour. Its parent sends EXPLORE.
A child sends ECHO, and only after its whole subtree has finished. Any
other neighbour sends EXPLORE too, which counts as an answer of 0. So a
node can count down from its degree, and it reaches 0 only when its
subtree is done, whatever the delivery order.

Messages are told apart by their high bits. Input indices are `0..7`,
EXPLORE is `0x10 + sender`, ECHO is `0x20 + size` and RESULT is
`0x30 + n`. A node's own input is always first in its queue, so it
knows all its neighbours before any EXPLORE arrives.

### Implementation

The register packs the neighbour set as a bitmask, along with the
parent, the countdown, the subtree total and a cursor for looping over
the neighbours:

```
# reg (bits):  0-7   NBRS     bit j set if v<j> is a neighbour
#              8-11  PARENT
#              12    VISITED
#              13    DONE
#              14    KIND     what fan sends: 0 EXPLORE, 1 RESULT
#              16-19 PENDING  neighbours I haven't heard from yet
#              20-23 TOTAL    nodes below me so far, then n once known
#              24-27 J        fan's cursor: a neighbour index...
#              28-36 B        ...and its bit, 2^J
#              40-   the message being handled
```

There's no shift operator, so `fan` walks `J` from 0 to 7 with `B = 2^J`
kept alongside it (doubling is `B + B`), and tests `NBRS & B`. Reading a
neighbour index `j` from the input sets bit `2^j` with a branch-free
table of comparisons.

A non-root node's handlers, from `v3.echo`:

```
explore {
    if reg & 0x1000 {
        # already visited: an answer of 0
        reg = reg - 0x10000
    } else {
        # first contact: the sender becomes my parent
        reg = (reg - (reg & 0xF00)) + (reg / 0x10000000000 - 0x10) * 0x100 + 0x1000 - 0x10000
        invoke fan
    }
    invoke check
}

check {
    if (reg / 0x10000 & 0xF) == 0 {
        send "node://v" .. (reg / 0x100 & 0xF) .. "/?n=" .. 0x20 + (reg / 0x100000 & 0xF) + 1
    }
}
```

`v0` starts out visited. It sends EXPLORE as it reads each neighbour,
and its `check` prints `n` and starts the RESULT flood instead of
echoing. The full files are in `solution/`.

### Complexity Analysis

- Messages: two per edge for EXPLORE and ECHO, plus two per edge for
  the RESULT flood, so `4|E|`. That's 112 for the complete graph on 8
  nodes.
- Time: proportional to the graph's diameter, three times over (explore
  out, echo back, result out).

**Follow-up:** RESULT could go down the tree only, `n - 1` messages
instead of `2|E|`, if each node remembered its children. Which nodes
are a node's children, and how many bits would that take?

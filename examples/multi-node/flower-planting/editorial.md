## Approach: Wait for the lower neighbours, then tell the higher ones

### Intuition

The greedy answer has a dependency built in: garden `i`'s flower
depends only on the flowers of its **lower-labelled** neighbours. So
each garden can work it out locally:

1. While reading the input, count the lower neighbours, and remember
   the higher ones in a bitmask.
2. Wait until every lower neighbour has said what it planted.
3. Plant the lowest type none of them has, print it, and tell every
   higher neighbour.

The order messages arrive in doesn't matter, since a garden takes the
union of its lower neighbours' flowers. And there are no cycles to
deadlock on, because every wait is on a lower label. A garden with no
lower neighbours (garden 1, say) plants type 1 as soon as it has read
its input. There's always a type left, since at most 3 neighbours can
use up at most 3 of the 4.

This is distributed graph colouring. The edges are directed from lower
to higher label, so the gardens' choices flow through the graph like a
dataflow program.

A flower is sent as its bit, `2^(type - 1)`, so the receiver can add
it to its set of used flowers with a single `|`:

```
reg = (reg | recv) + 0x100        # USED |= flower, HEARD + 1
```

### Implementation

The core of `g3.echo`. Every garden is the same apart from its label:

```
on_message {
    if reg & 0x100000 {
        # a lower neighbour's flower
        reg = (reg | recv) + 0x100
        invoke check
    } else {
        reg = recv * 0x10000000000 + reg
        if reg / 0x10000000000 == 0 {
            # end of input
            reg = reg + 0x100000
            invoke check
        } else if reg / 0x10000000000 < 3 {
            # a lower neighbour: one more to wait for
            reg = reg + 0x10
        } else {
            # a higher neighbour: set its bit, 2^(label - 1)
            reg = reg + 0x1000 * (
                (reg / 0x10000000000 == 1) + (reg / 0x10000000000 == 2) * 2
                + (reg / 0x10000000000 == 3) * 4 + (reg / 0x10000000000 == 4) * 8
                + (reg / 0x10000000000 == 5) * 16 + (reg / 0x10000000000 == 6) * 32
                + (reg / 0x10000000000 == 7) * 64 + (reg / 0x10000000000 == 8) * 128)
        }
        reg = reg & 0xFFFFFFFFFF
    }
}

check {
    if (reg / 0x10 & 0xF) == (reg / 0x100 & 0xF) {
        if (reg & 1) == 0 {
            reg = reg + 0x1000000
            print 1
        } else if (reg & 2) == 0 {
            reg = reg + 0x2000000
            print 2
        } else if (reg & 4) == 0 {
            reg = reg + 0x4000000
            print 3
        } else {
            reg = reg + 0x8000000
            print 4
        }
        invoke fan
        reg = reg & 0xFFFFFFFFFF
    }
}
```

`fan` walks the higher-neighbour bitmask and sends each one my
flower's bit.

### Complexity Analysis

- Messages: one per path, from its lower end to its higher end.
- Time: the longest chain of increasing labels along paths, since each
  garden waits for the one before it.

**Follow-up:** any valid planting is fine on LeetCode. If gardens could
choose in any order, how would neighbours that choose at the same time
avoid picking the same flower?

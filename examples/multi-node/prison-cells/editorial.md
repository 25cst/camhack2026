## Approach: Lockstep days over an asynchronous network

### Intuition

**Cutting `n` down.** From day 1 on, the 8 cells always repeat with a
period that divides 14, so after day 0 only `(n - 1) % 14 + 1` days need
simulating. That's at most 14 rounds of messages, even for `n = 10^9`.

**One day at a time.** Each cell sends its state for day `d` to its
neighbours. Once it has both neighbours' states for day `d`, it works
out its own state for day `d + 1`. That's all the rule needs, but the
network gets in the way: messages for different days can arrive in any
order, and a single register can't hold a history.

The key fact is that **a neighbour is never more than one day ahead.**
For my neighbour to work out day `d + 2`, it needs my state for day
`d + 1`, and I don't send that until I've reached day `d + 1` myself.
So a message from a neighbour is always for my current day or the next
one, and each side needs only two slots: today and tomorrow. A message
says which day it's for and who sent it:

```
message = SENDER * 0x100 + DAY * 2 + BIT
```

When both of today's slots are full, move on: compute the new bit, move
tomorrow's slots into today's, and tell the neighbours. Tomorrow's slots
might already be full too, so check again straight away. After day `n`,
print and stop. A cell stops sending once it reaches day `n`, and its
neighbours never need anything later, so the network goes quiet.

This is a *synchronizer*: it turns an asynchronous network into lockstep
rounds. The end cells are always vacant from day 1, but they still have
to take part each day: they keep their neighbour in step and stop its
slots from overflowing.

### Implementation

The cells between the ends, here `c3.echo`. `c0` and `c7` are the same
with one side removed. A slot holds `2 + bit` once it's filled, and 0
while it's empty.

```
# reg (bits):  0 BIT    4-7 DAY    8-11 N
#              12-13 / 14-15  left neighbour today / tomorrow
#              16-17 / 18-19  right neighbour today / tomorrow
#              32-  the message being handled

on_start {
    reg = recv + recv * 0x10
    if reg / 0x10 > 0 {
        reg = (reg & 1) + ((reg / 0x10 - 1) - (reg / 0x10 - 1) / 14 * 14 + 1) * 0x100
        invoke tell
    } else {
        print reg
    }
}

on_message {
    reg = recv * 0x100000000 + reg
    if reg / 0x10000000000 == 2 {
        if (reg / 0x200000000 & 0x7F) == (reg / 0x10 & 0xF) {
            reg = (reg & 0xFFFFFFFF) + (2 + (reg / 0x100000000 & 1)) * 0x1000
        } else {
            reg = (reg & 0xFFFFFFFF) + (2 + (reg / 0x100000000 & 1)) * 0x4000
        }
    } else {
        if (reg / 0x200000000 & 0x7F) == (reg / 0x10 & 0xF) {
            reg = (reg & 0xFFFFFFFF) + (2 + (reg / 0x100000000 & 1)) * 0x10000
        } else {
            reg = (reg & 0xFFFFFFFF) + (2 + (reg / 0x100000000 & 1)) * 0x40000
        }
    }
    invoke step
}

step {
    if (reg / 0x1000 & 3) * (reg / 0x10000 & 3) {
        reg = reg - (reg & 1) + ((reg / 0x1000 & 3) == (reg / 0x10000 & 3)) + 0x10
        reg = (reg & 0xFFF) + (reg / 0x4000 & 3) * 0x1000 + (reg / 0x40000 & 3) * 0x10000
        if (reg / 0x10 & 0xF) == (reg / 0x100 & 0xF) {
            print reg & 1
        } else {
            invoke tell
            invoke step
        }
    }
}

tell {
    send "node://c2/?n=" .. 3 * 0x100 + (reg / 0x10 & 0xF) * 2 + (reg & 1)
    send "node://c4/?n=" .. 3 * 0x100 + (reg / 0x10 & 0xF) * 2 + (reg & 1)
}
```

Comparing the two slots directly works because they hold `2 + bit`:
equal slots mean equal bits.

### Complexity Analysis

- Messages: 14 per simulated day (each of the 7 links, both ways), so
  at most 196.
- Time: one round of messages per day, so the run takes as long as the
  slowest neighbour, day after day.

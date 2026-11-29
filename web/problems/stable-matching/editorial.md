## Approach: Gale–Shapley, plus knowing when to stop

### Intuition

Gale–Shapley already reads like message passing: proposals and rejections are
messages. A proposer only needs its list and how far down it has got. A
receiver only needs its ranking and who it's holding on to. And the result
doesn't depend on order: whatever order the proposals arrive in, the algorithm
ends in the same proposer-optimal matching. So the matching itself is the easy
part.

```mermaid
sequenceDiagram
    participant P1 as p1 [1,2]
    participant P2 as p2 [1,2]
    participant R1 as r1 [2,1]
    participant R2 as r2 [2,1]
    P1->>R1: propose
    P2->>R1: propose
    Note over R1: holds p1, then trades up to p2
    R1->>P1: rejected
    P1->>R2: propose
    Note over R2: holds p1
    Note over R1,R2: both receivers engaged: it's over
    R1->>P2: you're with r1
    R2->>P1: you're with r2
```

**The hard part is printing.** A proposer can be dumped at any time, and a
receiver can trade up at any time, so nobody can print as soon as they're
matched. Nobody sees the whole picture, so somebody has to **detect the end**.

The trick: **once a receiver has been proposed to, it stays engaged.** It
might trade up, but it never goes back to having nobody. Now suppose all `n`
receivers are engaged. Then they hold `n` different proposers, which is all of
them, so:

- no proposer is free, so no proposal is on its way, and
- a rejection on its way would mean its proposer is free, so there aren't any
  of those either.

**At that moment, the matching is final.** So when a receiver gets engaged for
the first time, it tells every receiver, itself included. Once a receiver has
heard `n` of these, it prints its partner and tells the partner "it's over,
you're with me", and the proposer prints that.

### The messages

| to | message | meaning |
|---|---|---|
| receiver | `0x1000 + P * 0x100 + 4^(P-1)` | a proposal from `P` |
| receiver | `0x2000` | a receiver got engaged |
| proposer | `0` | rejected |
| proposer | `0x10 + R` | it's over, you're with `R` |

A receiver keeps its ranking as 2-bit ranks packed by proposer: proposer `P`'s
rank is `(RANKS / 4^(P-1)) & 3`. A proposal carries the proposer's `4^(P-1)`
along with its number, and the receiver keeps its partner's next to the
partner's number. Comparing two proposers is then a single expression:

```
(reg / (MSG & 0xFF) & 3) < (reg / (reg / 0x100000 & 0xFF) & 3)
```

A proposer keeps the receivers it hasn't tried as 3-bit entries, next one
lowest, so moving down the list is `LIST & 7` and `LIST / 8`.

### Implementation

`p1.echo`. Proposer `P` sends `0x1000 + P * 0x100 + 4^(P-1)` instead:

```
# reg (bits):  0-11  LIST     the receivers I haven't tried, 3 bits each,
#                             next one lowest
#              12-23 POS      where the next input value goes in LIST
#              24-27 TARGET   who I'm proposing to now
#              28    STARTED
#              32-   the message being handled

on_message {
    reg = recv * 0x100000000 + reg
    if reg / 0x100000000 >= 0x10 {
        print reg / 0x1000000 & 0xF
    } else if reg / 0x100000000 == 0 {
        reg = (reg & 0xFFFFFFFF) - (reg & 0xF000FFF) + (reg & 7) * 0x1000000 + (reg & 0xFFF) / 8
        invoke propose
    } else if reg & 0x10000000 {
        # LIST += value * POS, POS * 8
        reg = reg + reg / 0x100000000 * (reg / 0x1000 & 0xFFF) + (reg / 0x1000 & 0xFFF) * 7 * 0x1000
    } else {
        # my first choice: propose right away
        reg = reg + reg / 0x100000000 * 0x1000000 + 0x10000000 + 0x1000
        invoke propose
    }
    reg = reg & 0xFFFFFFFF
}

propose {
    send "node://r" .. (reg / 0x1000000 & 0xF) .. "/" .. 0x1000 + 1 * 0x100 + 1
}
```

`r1.echo`. Receiver `R` sends `0x10 + R` in the "it's over" message instead:

```
# reg (bits):  0-7   RANKS    proposer P's rank is (RANKS / 4^(P-1)) & 3
#              8-11  N        how many proposers there are
#              12-15 FIANCE   0 for nobody yet
#              16-19 ENGAGED  receivers known to be engaged
#              20-27 FPOS     4^(FIANCE-1)
#              32-   the message being handled

on_message {
    reg = recv * 0x100000000 + reg
    if reg / 0x100000000 < 0x10 {
        # the next proposer on my list has rank N
        reg = reg + 0x100 + (reg / 0x100 & 0xF) * ((reg / 0x100000000 == 1)
            + (reg / 0x100000000 == 2) * 4 + (reg / 0x100000000 == 3) * 16 + (reg / 0x100000000 == 4) * 64)
    } else if reg / 0x100000000 < 0x2000 {
        invoke propose
    } else {
        reg = reg + 0x10000
        if (reg / 0x10000 & 0xF) == (reg / 0x100 & 0xF) {
            print reg / 0x1000 & 0xF
            send "node://p" .. (reg / 0x1000 & 0xF) .. "/" .. 0x10 + 1
        }
    }
    reg = reg & 0xFFFFFFFF
}

propose {
    if (reg / 0x1000 & 0xF) == 0 {
        # my first proposal: I'm engaged from now on
        reg = reg + (reg / 0x100000000 / 0x100 & 0xF) * 0x1000 + (reg / 0x100000000 & 0xFF) * 0x100000
        send "node://r1/" .. 0x2000
        if (reg / 0x100 & 0xF) > 1 {
            send "node://r2/" .. 0x2000
        }
        if (reg / 0x100 & 0xF) > 2 {
            send "node://r3/" .. 0x2000
        }
        if (reg / 0x100 & 0xF) > 3 {
            send "node://r4/" .. 0x2000
        }
    } else if (reg / (reg / 0x100000000 & 0xFF) & 3) < (reg / (reg / 0x100000 & 0xFF) & 3) {
        # better than my fiance: swap
        send "node://p" .. (reg / 0x1000 & 0xF) .. "/0"
        reg = reg - (reg & 0xFF0F000) + (reg / 0x100000000 / 0x100 & 0xF) * 0x1000 + (reg / 0x100000000 & 0xFF) * 0x100000
    } else {
        send "node://p" .. (reg / 0x100000000 / 0x100 & 0xF) .. "/0"
    }
}
```

### Complexity Analysis

- Messages: at most `n²` proposals and as many rejections, plus `n²`
  engagement notices and `n` "it's over" messages.
- The engagement notices are the price of detecting the end: `n²` messages to
  learn one fact about everyone.

**Follow-up:** The notices could all go to just one receiver, `r1`, which
counts to `n` and tells everyone else it's over. How many messages does that
save, and why is it still correct?

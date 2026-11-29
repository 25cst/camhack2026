## Approach: Gale–Shapley, plus knowing when to stop

### Intuition

Gale–Shapley already reads like message passing: proposals and
rejections are messages. A proposer only needs its list and where it's
got to. A receiver only needs to know how it ranks the proposers and
who it's holding on to. And the result doesn't depend on order:
whichever order the proposals arrive in, the algorithm ends in the same
proposer-optimal matching. So the matching itself is the easy part.

**The hard part is printing.** A proposer can be dumped at any time,
and a receiver can trade up at any time, so neither can print as soon
as it's matched. Nobody sees the whole picture, so somebody has to
**detect the end**.

The trick: **once a receiver has been proposed to, it stays engaged.**
It might trade up, but it never goes back to having nobody. Now
suppose all `n` receivers are engaged. Then they hold `n` different
proposers, which is all of them, so:

- no proposer is free, so there's no proposal in flight, and
- a rejection in flight would mean its proposer was free, so there
  aren't any of those either.

**At that moment, the matching is final.** So when a receiver gets
engaged for the first time, it tells every receiver, itself included.
Once a receiver has heard `n` of these, it prints its fiancé and tells
the fiancé "it's over, you're with me", and the proposer prints that.

### The messages

| to        | message                         | meaning                   |
| --------- | ------------------------------- | ------------------------- |
| receiver  | `0x1000 + P * 0x100 + 4^(P-1)`  | a proposal from `P`       |
| receiver  | `0x2000`                        | a receiver got engaged    |
| proposer  | `0`                             | rejected                  |
| proposer  | `0x10 + R`                      | it's over, you're with `R` |

A receiver keeps its ranking as 2-bit ranks packed by proposer:
proposer `P`'s rank is `(RANKS / 4^(P-1)) & 3`. A proposal carries the
proposer's `4^(P-1)` along with its number, and the receiver keeps its
fiancé's beside the fiancé's number. Comparing two proposers is then a
single expression:

```
(reg / (MSG & 0xFF) & 3) < (reg / (reg / 0x100000 & 0xFF) & 3)
```

A proposer keeps its untried receivers as 3-bit entries, next one
lowest, so moving down the list is `LIST & 7` and `LIST / 8`.

### Implementation

The proposal handler of a receiver (`r2.echo`). `MSG` is
`reg / 0x100000000`:

```
propose {
    if (reg / 0x1000 & 0xF) == 0 {
        # my first proposal: I'm engaged from now on
        reg = reg + (reg / 0x100000000 / 0x100 & 0xF) * 0x1000 + (reg / 0x100000000 & 0xFF) * 0x100000
        send "node://r1/?n=" .. 0x2000
        if (reg / 0x100 & 0xF) > 1 {
            send "node://r2/?n=" .. 0x2000
        }
        if (reg / 0x100 & 0xF) > 2 {
            send "node://r3/?n=" .. 0x2000
        }
        if (reg / 0x100 & 0xF) > 3 {
            send "node://r4/?n=" .. 0x2000
        }
    } else if (reg / (reg / 0x100000000 & 0xFF) & 3) < (reg / (reg / 0x100000 & 0xFF) & 3) {
        # better than my fiance: swap
        send "node://p" .. (reg / 0x1000 & 0xF) .. "/?n=0"
        reg = reg - (reg & 0xFF0F000) + (reg / 0x100000000 / 0x100 & 0xF) * 0x1000
            + (reg / 0x100000000 & 0xFF) * 0x100000
    } else {
        send "node://p" .. (reg / 0x100000000 / 0x100 & 0xF) .. "/?n=0"
    }
}
```

### Complexity Analysis

- Messages: at most `n²` proposals and as many rejections, plus `n²`
  engagement notices and `n` "it's over" messages.
- The engagement notices are the price of termination detection:
  `n²` messages to learn one global fact.

**Follow-up:** the notices could go to just one receiver, `r1`, which
counts to `n` and tells everyone else it's over. How many messages does
that save, and why is it still correct?

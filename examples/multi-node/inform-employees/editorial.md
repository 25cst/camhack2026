## Approach: Report in, then pass the news down

### Intuition

The news travels down the tree. Each employee hears it at
`their manager's minute + their manager's informTime`, and every
employee works that out locally, given the news and the time it was
sent.

The catch is that the tree is only known from below: an employee knows
its manager, and a manager doesn't know its reports. So the first thing
every employee does is send its manager a "reports to you" message. The
manager stores its reports in a bitmask.

That raises the race this problem is really about: **the news and a
report can reach a manager in either order.**

- **Report first:** the manager adds the report to its list and tells
  it when the news comes.
- **News first:** the manager passes the news to everyone already on
  its list. A report that registers after that is told straight away,
  since the manager already knows the minute.

Both orders give the same minute, so the output is the same either way.
Each employee prints once, when the news reaches it. No one has to
detect the end, because the network simply goes quiet.

A registration carries the sender twice, as an index (to reply to) and
as a bit (to add to the mask): `0x10000 + EMP * 0x100 + 2^EMP`. The news
is just the minute it's heard, which is always below `0x10000`.

### Implementation

Employee 3 (`e3.echo`). The others differ only in their number and
bit:

```
on_message {
    if (reg / 0x200000 & 3) == 0 {
        # input: my manager, -1 for the head
        reg = recv + 1 + 0x200000
    } else if (reg / 0x200000 & 3) == 1 {
        # input: my informTime
        if (reg & 0xFFF) == 0 {
            reg = recv + 0x400000 + 0x100000
            print 0
        } else {
            send "node://e" .. (reg & 0xFFF) - 1 .. "/?n=" .. 0x10000 + 3 * 0x100 + 8
            reg = recv + 0x400000
        }
    } else {
        reg = recv * 0x10000000000 + reg
        if reg / 0x10000000000 >= 0x10000 {
            # a report: remember it, and if I've heard the news, tell it now
            reg = reg | (reg / 0x10000000000 & 0xFF) * 0x1000
            if reg & 0x100000 {
                send "node://e" .. (reg / 0x10000000000 & 0xF00) / 0x100
                    .. "/?n=" .. (reg / 0x1000000 & 0x1FFF) + (reg & 0xFFF)
            }
            reg = reg & 0xFFFFFFFFFF
        } else {
            # the news
            reg = (reg & 0xFFFFFFFFFF) + reg / 0x10000000000 * 0x1000000 + 0x100000
            print reg / 0x1000000 & 0x1FFF
            invoke fan
            reg = reg & 0xFFFFFFFFFF
        }
    }
}
```

`fan` walks the report bitmask, with an index `J` and its bit `2^J`
side by side since there's no shift operator. It sends each report the
minute it hears the news. See `solution/e3.echo` for the field layout.

### Complexity Analysis

- Messages: `2(n - 1)`, one registration and one piece of news per
  employee other than the head.
- Time: the news takes one hop per level of the tree.

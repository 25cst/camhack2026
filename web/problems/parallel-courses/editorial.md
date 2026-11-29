## Approach: Every course is a dataflow node

### Intuition

A course finishes `time[i]` months after its **last** prerequisite does:

```
finish[i] = time[i] + max(finish[p] for each prerequisite p)
```

That's a dataflow program, and each course can work it out on its own: wait
for one "finished at month M" message from each prerequisite, keep the
maximum, add its own time, and tell the courses that need it.

The catch is the last step. A course knows its prerequisites, but not the
courses that depend on it. So each course first sends every prerequisite a
"tell me when you finish" request. Requests and finishes can cross in either
order, and both orders work:

- **Request first:** the prerequisite adds the course to its bitmask of
  dependants and tells it once it finishes.
- **Finished first:** the prerequisite answers straight away with its finish
  month.

```mermaid
sequenceDiagram
    participant C1 as c1 (3 months)
    participant C2 as c2 (2 months)
    participant C3 as c3 (5 months, needs 1 and 2)
    C3->>C1: tell me when you finish
    C3->>C2: tell me when you finish
    Note over C2: no prerequisites: done at 2
    Note over C1: no prerequisites: done at 3
    C2->>C3: finished at 2
    C1->>C3: finished at 3
    Note over C3: both in: max(2, 3) + 5 = 8
```

A course with no prerequisites finishes at `time[i]` as soon as it reads the
`0` that ends its input. The maximum doesn't care what order the finishes
arrive in, and each course knows from its input how many to wait for, so each
course prints exactly once.

### The messages

| message | meaning |
|---|---|
| `M < 0x2000` | a prerequisite finished at month `M` |
| `0x2000 + C * 0x100 + 2^(C-1)` | course `C` needs me |

A request carries the sender twice: as a number, to send the answer to, and as
a bit, to add to the bitmask of dependants. The maximum is worked out without
an `if`: `MONTH + (M > MONTH) * (M - MONTH)`.

### Implementation

`c1.echo`. The others differ only in their own number in the request, which
is `0x2000 + C * 0x100 + 2^(C-1)` for course `C`:

```
# reg (bits):  0-11  TIME
#              12-15 NEEDS    how many prerequisites I have
#              16-19 DONE     how many of them have finished
#              20-27 AFTER    bit j-1 set if course j needs me
#              28-29 READ     0 time next, 1 prerequisites, 2 input done
#              30    FINISHED
#              32-45 MONTH    latest prerequisite finish, then my own
#              48-   the message being handled, then fan's cursor:
#                    J (48-51) and B = 2^J (52-60)

on_message {
    if (reg / 0x10000000 & 3) == 0 {
        reg = recv + 0x10000000
    } else {
        reg = recv * 0x1000000000000 + reg
        if (reg / 0x10000000 & 3) == 1 {
            if reg / 0x1000000000000 == 0 {
                reg = reg + 0x10000000
                invoke check
            } else {
                reg = reg + 0x1000
                send "node://c" .. reg / 0x1000000000000 .. "/" .. 0x2000 + 1 * 0x100 + 1
            }
        } else if reg / 0x1000000000000 >= 0x2000 {
            reg = reg | (reg / 0x1000000000000 & 0xFF) * 0x100000
            if reg & 0x40000000 {
                send "node://c" .. (reg / 0x1000000000000 & 0xF00) / 0x100
                    .. "/" .. (reg / 0x100000000 & 0x3FFF)
            }
        } else {
            # MONTH = max(MONTH, M), DONE + 1
            reg = reg + 0x10000 + (reg / 0x1000000000000 > (reg / 0x100000000 & 0x3FFF))
                * (reg / 0x1000000000000 - (reg / 0x100000000 & 0x3FFF)) * 0x100000000
            invoke check
        }
        reg = reg & 0xFFFFFFFFFFFF
    }
}

check {
    if (reg / 0x1000 & 0xF) == (reg / 0x10000 & 0xF) {
        reg = (reg & 0xFFFFFFFFFFFF) + (reg & 0xFFF) * 0x100000000 + 0x40000000
        print reg / 0x100000000 & 0x3FFF
        invoke fan
    }
}

# Tell every course that needs me when I finished.
fan {
    reg = (reg & 0xFFFFFFFFFFFF) + 0x10000000000000
    invoke fan_step
}

fan_step {
    if reg / 0x100000 & reg / 0x10000000000000 {
        send "node://c" .. (reg / 0x1000000000000 & 0xF) + 1 .. "/" .. (reg / 0x100000000 & 0x3FFF)
    }
    if reg / 0x10000000000000 < 0x80 {
        reg = reg + reg / 0x10000000000000 * 0x10000000000000 + 0x1000000000000
        invoke fan_step
    }
}
```

### Complexity Analysis

- Messages: two per relation, a request and a finish.
- Time: the longest chain of prerequisites. Courses on separate chains really
  do run at the same time.

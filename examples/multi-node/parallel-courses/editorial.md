## Approach: Every course is a dataflow node

### Intuition

A course finishes `time[i]` months after its **last** prerequisite
does:

```
finish[i] = time[i] + max(finish[p] for each prerequisite p)
```

That's a dataflow program, and each course can compute it locally: wait
for one "finished at month M" message from each prerequisite, keep the
maximum, add your own time, and tell the courses that need you.

The catch is the last part. A course knows its prerequisites but not
the courses that depend on it. So, as in Inform All Employees, each
course first sends every prerequisite a "tell me when you finish"
message. The two orders work out the same:

- **Request first:** the prerequisite adds the course to its bitmask of
  dependants and tells it once it finishes.
- **Finished first:** the prerequisite answers straight away with its
  finish month.

A course with no prerequisites finishes at `time[i]`, as soon as it
reads the `0` that ends its input. The maximum doesn't care what order
the finish messages arrive in, and the count of prerequisites is known
from the input, so each course prints exactly once.

The maximum is branch-free: `MONTH + (M > MONTH) * (M - MONTH)`.

### Implementation

The handler for a prerequisite's finish message, from `c5.echo`. The
message `M` sits above bit 48 while it's handled:

```
# MONTH = max(MONTH, M), DONE + 1
reg = reg + 0x10000 + (reg / 0x1000000000000 > (reg / 0x100000000 & 0x3FFF))
    * (reg / 0x1000000000000 - (reg / 0x100000000 & 0x3FFF)) * 0x100000000
invoke check
```

```
check {
    if (reg / 0x1000 & 0xF) == (reg / 0x10000 & 0xF) {
        # every prerequisite is done: MONTH += TIME
        reg = (reg & 0xFFFFFFFFFFFF) + (reg & 0xFFF) * 0x100000000 + 0x40000000
        print reg / 0x100000000 & 0x3FFF
        invoke fan
    }
}
```

A request from course `C` is `0x2000 + C * 0x100 + 2^(C-1)`, which
gives both the index to reply to and the bit to add. A finish month is
always below `0x2000`. The full files, with their field layout, are in
`solution/`.

### Complexity Analysis

- Messages: two per relation, a request and a finish.
- Time: the critical path, the longest chain of prerequisites. Courses
  on separate chains really do run at the same time.

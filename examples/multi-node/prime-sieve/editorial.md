## Approach: A pipeline of filters, one number at a time

### Intuition

This is the sieve from Hoare's *Communicating Sequential Processes*. Put
the filters in a line. The first number to reach a filter is a prime:
every smaller prime has a filter of its own further up the line, and
none of them divides this number. The filter keeps it, prints it, and
from then on drops its multiples and passes everything else down the
line.

File order does the rest: `f0` prints 2, `f1` prints 3, `f2` prints 5,
and so on. There are 10 primes below 30, so ten filters are enough.

The catch is the word *first*. If `gen` sends 2, 3, 4, ... all at once,
the network reorders them. `f0` might see 9 first and declare it prime.
So the filters have to see their numbers in increasing order, and the
simplest way to make sure is to have only one number in flight at a
time:

- `gen` sends the next number only after the last one has been dealt
  with.
- Whichever filter a number stops at (kept as a prime, or dropped as a
  multiple) sends `gen` an ack.

### Implementation

`gen.echo`:

```
# reg = N * 0x100 + LAST
on_start {
    reg = recv * 0x100 + 2
    send "node://f0/?n=2"
}

on_message {
    reg = reg + recv          # acks are 0
    if (reg & 0xFF) < reg / 0x100 {
        reg = reg + 1
        send "node://f0/?n=" .. (reg & 0xFF)
    }
}
```

`f3.echo` (`f9` is the same without the last branch):

```
# reg = PRIME, with the number being handled on top
on_message {
    reg = recv * 0x100 + reg
    if (reg & 0xFF) == 0 {
        reg = reg / 0x100
        print reg
        send "node://gen/?n=0"
    } else if reg / 0x100 - reg / 0x100 / (reg & 0xFF) * (reg & 0xFF) == 0 {
        reg = reg & 0xFF
        send "node://gen/?n=0"
    } else {
        send "node://f4/?n=" .. reg / 0x100
        reg = reg & 0xFF
    }
}
```

### Complexity Analysis

- Messages: each number travels to the filter it stops at, plus one ack.
  That's 109 for `N = 30`.
- Time: the numbers go through one at a time, so the whole run is
  sequential.

**Follow-up:** make it a real pipeline, with every filter busy at once.
It's enough for each *link* to keep its numbers in order: a filter could
send its next number only after the filter below acks the last one, so
numbers flow down the line in step.

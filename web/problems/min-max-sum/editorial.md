## Approach: One answer per node, then take turns

### Intuition

Every node gets the whole input, so each one can work out one answer on its
own: `min` keeps the smallest value, `max` the largest and `sum` the total.
None of them needs to hear from the others to get its answer right.

The one thing to coordinate is the end of the input. `min` puts each
message above its answer, so it can spot the `0`. `sum` can't: its total can
take 47 bits, which leaves no room to look at the message first, and adding
`0` changes nothing. So the news is passed along: `min` prints and tells
`max` the input is over, and `max` prints and tells `sum`.

```mermaid
sequenceDiagram
    participant MIN as min
    participant MAX as max
    participant SUM as sum
    Note over MIN,SUM: every node reads 5, 3, 9, 1, 0
    Note over MIN: the 0: print 1
    MIN->>MAX: -1
    Note over MAX: print 9
    MAX->>SUM: -2^62
    Note over SUM: print 18
```

Messages from other nodes arrive after all of the input, so when `max` gets
the turn message it has already seen every value.

### Algorithm

1. `min` and `max` hold their answer in bits 0-29. Each message goes into bits
   32 and up (`reg = recv << 32 | reg`), so it can be compared with the answer
   and then either kept or dropped.
2. When `min` reads the `0`, it prints and sends `-1` to `max`.
3. A negative message can only be that `-1`, so `max` prints and sends a turn
   message to `sum`.
4. `sum` adds every message to `reg`. Its turn message is `-2^62`, far below
   any sum, so `reg` turns negative exactly when it arrives, and the answer is
   `reg + 2^62`.

### Implementation

`min.echo`

```
# reg: smallest so far in bits 0-29, the new message in bits 32 and up.
on_start {
    reg = 0x3FFFFFFF
}

on_message {
    reg = recv << 32 | reg
    if reg >> 32 == 0 {
        print reg & 0x3FFFFFFF
        send "node://max/-1"
        reg = 0
    } else if reg >> 32 < (reg & 0x3FFFFFFF) {
        reg = reg >> 32
    } else {
        reg = reg & 0x3FFFFFFF
    }
}
```

`max.echo`

```
# reg: largest so far in bits 0-29, the new message in bits 32 and up.
on_message {
    reg = recv << 32 | reg
    if reg < 0 {
        # -1 from min: min has printed, so it's our turn
        print reg & 0x3FFFFFFF
        send "node://sum/-4611686018427387904"
    } else if reg >> 32 > (reg & 0x3FFFFFFF) {
        reg = reg >> 32
    } else {
        reg = reg & 0x3FFFFFFF
    }
}
```

`sum.echo`

```
# reg: the running sum. max's turn signal is -2^62, far below any sum.
on_message {
    reg = reg + recv
    if reg < 0 {
        print reg + 0x4000000000000000
    }
}
```

### Complexity Analysis

- Time complexity: `O(n)`, each node handles each message once.
- Space complexity: `O(1)`, one register per node.

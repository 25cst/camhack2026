## Approach: Sleep sort, then one pass

### Intuition

On a sorted list this is easy: walk along it, and keep the length of the
current run and the best run so far. [Sleep sort](/problems/sleep-sort) hands
us the sorted list one number at a time, so the walk happens as the replies
arrive.

Each reply `v` is compared with the previous one, `LAST`:

```mermaid
flowchart TD
    A["v comes back"] --> B{"v == LAST + 1?"}
    B -- yes --> C["RUN + 1"]
    B -- no --> D{"v == LAST?"}
    D -- "yes, a repeat" --> E["RUN unchanged"]
    D -- no --> F["RUN = 1"]
    C --> G["BEST = max(BEST, RUN)<br/>LAST = v"]
    E --> G
    F --> G
    G --> H{"all back?"}
    H -- yes --> I["print BEST"]
```

Repeats sleep for the same time, so they come back one after the other and
are easy to skip.

As in [Missing Number](/problems/missing-number), the program counts the
inputs, and it knows it's done when that many replies are back.

### Details

- `LAST` is stored as `LAST + 1`, so `0` can mean "nothing yet". With nothing
  yet, `LAST + 1 == 0`. If the first value is `0` it looks like "one more than
  the last", which takes `RUN` from `0` to `1`, as it should. Any other first
  value starts a new run of `1`.
- The maximum is worked out without an `if`:
  `BEST + (RUN > BEST) * (RUN - BEST)`.

### Implementation

```
# reg (bits):  0-7 INPUTS   8-15 BACK   16-23 LAST + 1 (0: none yet)
#              24-31 RUN    32-39 BEST  48- the message
on_message {
    reg = recv * 0x1000000000000 + reg
    if reg / 0x1000000000000 < 1000 {
        # an input: sleep on it, and count it
        send "https://" .. reg / 0x1000000000000 * 10 .. ".echo-server.siri.ws/" .. reg / 0x1000000000000 + 1000
        reg = (reg & 0xFFFFFFFFFFFF) + 1
    } else {
        reg = reg - 1000 * 0x1000000000000
        if (reg / 0x10000 & 0xFF) == reg / 0x1000000000000 {
            # one more than the last: the run goes on
            reg = reg + 0x1000000
        } else if (reg / 0x10000 & 0xFF) != reg / 0x1000000000000 + 1 {
            # a gap: a new run of 1
            reg = reg - (reg & 0xFF000000) + 0x1000000
        }
        # BEST = max(BEST, RUN), LAST = v, BACK + 1
        reg = (reg & 0xFFFFFFFFFFFF) - (reg & 0xFF0000) + (reg / 0x1000000000000 + 1) * 0x10000 + 0x100
            + ((reg / 0x1000000 & 0xFF) > (reg / 0x100000000 & 0xFF))
            * ((reg / 0x1000000 & 0xFF) - (reg / 0x100000000 & 0xFF)) * 0x100000000
        if (reg / 0x100 & 0xFF) == (reg & 0xFF) {
            print reg / 0x100000000 & 0xFF
        }
    }
}
```

### Complexity Analysis

- Time: about `10 * max(nums)` ms of waiting. The usual solution is a hash set
  in `O(n)`; here the network does the sorting.
- Messages: `2n`.
- Space: `O(1)`: five small fields in one register.

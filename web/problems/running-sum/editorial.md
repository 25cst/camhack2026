## Approach: Accumulate in the register

### Intuition

The running sum after message `i` is the running sum after message `i - 1`
plus message `i`. We only ever need the previous sum, which fits in `reg`.

### Algorithm

1. `reg` starts at `0`.
2. On every message, `reg = reg + recv`.
3. `print reg`.

### Implementation

```
on_message {
    reg = reg + recv
    print reg
}
```

### Complexity Analysis

| | Complexity |
|---|---|
| Time | `O(n)` |
| Space | `O(1)` |

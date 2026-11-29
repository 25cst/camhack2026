## Approach: Accumulate in the register

### Intuition

The running sum after message `i` is the running sum after message `i - 1`
plus message `i`. We only ever need the previous sum, which fits in `REG`.

### Algorithm

1. `REG` starts at `0`.
2. On every message, `STORE REG + RECV`.
3. `PRINT REG`.

### Implementation

```
on_message {
    STORE REG + RECV
    PRINT REG
}
```

### Complexity Analysis

| | Complexity |
|---|---|
| Time | `O(n)` |
| Space | `O(1)` |

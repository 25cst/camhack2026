## Approach: A packed register and a tail call

### Intuition

Each step needs three numbers: how many are left to print, `F(k)` and
`F(k + 1)`. With `n <= 38`, every Fibonacci number involved is below `10^8`, so they
fit side by side in decimal, with the count above them:

```
reg = left * 10^16 + F(k) * 10^8 + F(k + 1)
```

`invoke` as the last statement of a procedure is a loop, so `step` prints
`F(k)` and calls itself until `left` reaches `0`.

### Implementation

```
on_message {
    reg = recv * 10000000000000000 + 1
    invoke step
}

step {
    if reg / 10000000000000000 {
        print reg / 100000000 - reg / 10000000000000000 * 100000000
        reg = (reg / 10000000000000000 - 1) * 10000000000000000
            + (reg - reg / 100000000 * 100000000) * 100000000
            + (reg / 100000000 - reg / 10000000000000000 * 100000000)
            + (reg - reg / 100000000 * 100000000)
        invoke step
    }
}
```

### Complexity Analysis

- Time complexity: `O(n)`, one `print` per number.
- Space complexity: `O(1)`, everything lives in the register.

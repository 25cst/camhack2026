---
id: 4
title: Half Adder
difficulty: Easy
tags: Logic Gates, Diagram
---

Build a half adder out of two gates. Each file is one gate:

- `xor.echo` drives **SUM**: `a XOR b`
- `and.echo` drives **CARRY**: `a AND b`

Each gate receives the two input bits as messages and must `PRINT` its output.
The output is each file's printed lines in file-name order, so `and.echo` (the
carry) comes first and the output reads as the two-bit sum.

To light up the **Diagram** tab as well, send your output to the gate's wire:

```
SEND "http://diagram/wire/sum/" ++ REG
```

The wires are `sum` and `carry`. The diagram replies `0`.

**Example 1:**

```
Input: messages = [1,1]
Output:
1
0
Explanation: 1 + 1 = 10 in binary: CARRY = 1, SUM = 0.
```

**Example 2:**

```
Input: messages = [1,0]
Output:
0
1
```

**Constraints:**

- `messages` is `[a, b]` with `a` and `b` each `0` or `1`.

---
id: 7
title: Add Two Numbers
difficulty: Easy
tags: Nodes, Math, Chain
---

You're given two non-negative numbers of at most 4 digits each, stored
**one digit per node**, least significant digit first. Node `d<i>` holds
place `i` (ones in `d0`, tens in `d1`, and so on). It receives two
messages: digit `i` of the first number, then digit `i` of the second.
If one number is shorter, its missing digits are given as `0`. Nodes
past the end of both numbers receive nothing.

Print the sum, least significant digit first, one digit per line, with
no leading zeros (so the last line printed is the sum's most significant
digit).

Node `d<i>` can only send to `d<i+1>`.

**Example 1:**

```
Input: d0 = [2,5], d1 = [4,6], d2 = [3,4], d3 = [], d4 = []
Output:
7
0
8
Explanation: 342 + 465 = 807.
```

**Example 2:**

```
Input: d0 = [0,0], d1 = [], d2 = [], d3 = [], d4 = []
Output:
0
```

**Example 3:**

```
Input: d0 = [9,9], d1 = [9,9], d2 = [9,9], d3 = [9,0], d4 = []
Output:
8
9
9
0
1
Explanation: 9999 + 999 = 10998.
```

**Constraints:**

- Both numbers have between 1 and 4 digits, so `d4` never gets input.
- Every digit is between `0` and `9`.
- Neither number has leading zeros, except the number `0` itself.

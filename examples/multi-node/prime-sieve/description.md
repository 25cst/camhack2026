---
id: 9
title: Prime Sieve Pipeline
difficulty: Medium
tags: Nodes, Pipeline, Flow Control
timeLimit: 10000
---

Print every prime up to `N`, smallest first, one per line.

The only node with input is `gen`, which receives `N`. There are ten
more nodes, `f0` to `f9`, and each can hold one number in its register.
Messages between nodes can arrive **in any order**.

The output is each node's printed lines in file-name order: `f0` to
`f9`, then `gen`.

**Example 1:**

```
Input: gen = [10]
Output:
2
3
5
7
```

**Example 2:**

```
Input: gen = [2]
Output:
2
```

**Constraints:**

- `2 <= N <= 30`

**Hint:** if `f0` were sure to see `2` before anything else, it could
keep `2` and pass on only the odd numbers.

---
id: 8
title: Find the Winner of the Circular Game
difficulty: Medium
tags: Nodes, Ring, Simulation
timeLimit: 10000
---

`n` friends sit in a circle, numbered `1` to `n` clockwise. Friend `i`
is the node `f<i>`. Starting from friend 1, count `k` friends clockwise,
including the one you start at. The last friend counted leaves the
circle. Counting starts again from the friend just clockwise of the one
who left, and the game continues until one friend is left, who is the
winner.

Every friend must print **when they left**: `1` for the first to leave,
`2` for the second, and so on. The winner prints `n`. In file order
that's one line per friend, from friend 1 to friend `n`.

Only `f1` receives input: `n`, then `k`. Nodes `f<i>` with `i > n` sit
out the game and print nothing.

**Example 1:**

```
Input: f1 = [5,2]
Output:
3
1
5
2
4
Explanation: friends leave in the order 2, 4, 1, 5, and friend 3 wins.
So friend 1 left third, friend 2 first, friend 3 won (5), friend 4 left
second and friend 5 fourth.
```

**Example 2:**

```
Input: f1 = [6,5]
Output:
6
4
5
2
1
3
Explanation: friends leave in the order 5, 4, 6, 2, 3, and friend 1 wins.
```

**Constraints:**

- `1 <= k <= n <= 9`

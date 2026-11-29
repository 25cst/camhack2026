---
id: 12
title: Prison Cells After N Days
difficulty: Hard
tags: Nodes, Cellular Automaton, Synchronization
timeLimit: 5000
---

There are 8 prison cells in a row, and each is either occupied (`1`) or
vacant (`0`). Each day, a cell's state changes:

- If both its neighbours are occupied, or both are vacant, it becomes
  occupied.
- Otherwise it becomes vacant.

The first and last cells have only one neighbour each, so from day 1 on
they're always vacant.

Each cell is a node, `c0` to `c7`, and can only send to the cells next
to it. Cell `i` receives `cells[i]`, then `n`. Every cell must print its
state **after `n` days**, so in file order the output is the row of
cells.

Messages can arrive **in any order**, and some cells may run far ahead
of others.

**Example 1:**

```
Input: cells = [0,1,0,1,1,0,0,1], n = 7
       (c0 = [0,7], c1 = [1,7], c2 = [0,7], ..., c7 = [1,7])
Output:
0
0
1
1
0
0
0
0
Explanation:
Day 0: [0, 1, 0, 1, 1, 0, 0, 1]
Day 1: [0, 1, 1, 0, 0, 0, 0, 0]
Day 2: [0, 0, 0, 0, 1, 1, 1, 0]
Day 3: [0, 1, 1, 0, 0, 1, 0, 0]
Day 4: [0, 0, 0, 0, 0, 1, 0, 0]
Day 5: [0, 1, 1, 1, 0, 1, 0, 0]
Day 6: [0, 0, 1, 0, 1, 1, 0, 0]
Day 7: [0, 0, 1, 1, 0, 0, 0, 0]
```

**Example 2:**

```
Input: cells = [1,0,0,1,0,0,1,0], n = 1000000000
Output:
0
0
1
1
1
1
1
0
```

**Constraints:**

- `cells[i]` is `0` or `1`.
- `0 <= n <= 10^9`

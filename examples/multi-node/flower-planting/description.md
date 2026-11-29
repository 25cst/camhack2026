---
id: 16
title: Flower Planting With No Adjacent
difficulty: Medium
tags: Nodes, Graph Coloring
timeLimit: 5000
---

There are `n` gardens, labelled `1` to `n`, and each is a node,
`g<i>`. Some pairs of gardens are joined by paths, and each garden has
**at most 3** paths. There are 4 types of flower, `1` to `4`.

Plant one type in each garden so that gardens joined by a path have
different types. LeetCode accepts any valid answer. Here the answer is
the greedy one: go through the gardens in order of label, and plant in
each the lowest type that none of its lower-labelled neighbours has.

Garden `i` receives the labels of its neighbours, then `0`, and can only
send to its neighbours. **Every garden** prints its flower type.

**Example 1:**

```
Input: n = 3, paths = [[1,2],[2,3],[3,1]]
       (g1 = [2,3,0], g2 = [1,3,0], g3 = [1,2,0])
Output:
1
2
3
```

**Example 2:**

```
Input: n = 4, paths = [[1,2],[3,4]]
       (g1 = [2,0], g2 = [1,0], g3 = [4,0], g4 = [3,0])
Output:
1
2
1
2
```

**Example 3:**

```
Input: n = 4, paths = [[1,2],[2,3],[3,4],[4,1],[1,3],[2,4]]
Output:
1
2
3
4
```

**Constraints:**

- `1 <= n <= 8`
- No garden has more than 3 paths, and no path joins a garden to
  itself.

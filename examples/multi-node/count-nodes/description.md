---
id: 13
title: Count the Nodes
difficulty: Hard
tags: Nodes, Graph, Termination Detection
timeLimit: 5000
---

Some of the nodes `v0` to `v7` form a **connected, undirected graph**.
Each node in the graph receives its adjacency list, the indices of its
neighbours, and can only send to those neighbours. Nodes that aren't in
the graph receive nothing.

Every node in the graph must print `n`, the number of nodes in the
graph.

No node knows how big the graph is or what it looks like beyond its own
neighbours, and messages can arrive in any order. `v0` is always in the
graph.

**Example 1:**

```
Input: graph = [[1,2],[0,2],[0,1,3],[2]]
       (v0 = [1,2], v1 = [0,2], v2 = [0,1,3], v3 = [2], v4 .. v7 = [])
Output:
4
4
4
4
```

**Example 2:**

```
Input: graph = [[1],[0]]
Output:
2
2
```

**Example 3:**

```
Input: graph = [[1,4],[0,2],[1,3],[2,4],[3,0]]
Output:
5
5
5
5
5
Explanation: a ring of five.
```

**Constraints:**

- `2 <= n <= 8`
- The graph is connected, with no self-loops or repeated edges.
- Only `v0` .. `v<n-1>` are in the graph, and `v0` is always one of
  them.

**Hint:** the hard part isn't counting, it's knowing when you've
finished. A node can't tell "no more messages are coming" from "they
haven't arrived yet".

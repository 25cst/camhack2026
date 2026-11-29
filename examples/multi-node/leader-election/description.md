---
id: 11
title: Leader Election in a Ring
difficulty: Medium
tags: Nodes, Ring, Distributed Algorithms
timeLimit: 5000
---

Five nodes, `n0` to `n4`, sit in a ring. Each can send only to the next
node clockwise: `n0` to `n1`, ..., `n4` to `n0`. Each node receives its
own **ID**, and the IDs are all different.

The node with the largest ID is the leader. **Every** node must print
the leader's ID.

Messages can arrive in any order. Nobody knows the other nodes' IDs,
and the node that starts with the leader's ID doesn't know it's the
leader either.

**Example 1:**

```
Input: n0 = [3], n1 = [1], n2 = [4], n3 = [5], n4 = [2]
Output:
5
5
5
5
5
```

**Example 2:**

```
Input: n0 = [5], n1 = [4], n2 = [3], n3 = [2], n4 = [1]
Output:
5
5
5
5
5
```

**Constraints:**

- `1 <= ID <= 1000`, all different.

**Follow-up:** can you use fewer than `n²` messages in the worst case?
And could every node run *exactly* the same code, if `node://next`
existed?

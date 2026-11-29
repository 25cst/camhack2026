---
id: 13
title: Leader Election in a Ring
difficulty: Medium
tags: Nodes, Ring, Distributed Algorithms
timeLimit: 3000
---

Five nodes, `n0` to `n4`, sit in a ring. Each can only send to the next node clockwise: `n0` to `n1`, `n1` to `n2`, and so on, with `n4` sending to `n0`. Each node receives its own **ID**, and all the IDs are different.

The node with the largest ID is the leader. **Every** node must print the leader's ID, once.

Nobody knows the other nodes' IDs. The node with the largest ID doesn't know it's the leader either. Messages from different senders can arrive in any order.

**Example 1:**

```
Input: n0 = [3], n1 = [1], n2 = [4], n3 = [5], n4 = [2]
Output:
[n0] 5
[n1] 5
[n2] 5
[n3] 5
[n4] 5
```

**Example 2:**

```
Input: n0 = [5], n1 = [4], n2 = [3], n3 = [2], n4 = [1]
Output:
[n0] 5
[n1] 5
[n2] 5
[n3] 5
[n4] 5
```

**Constraints:**

- `1 <= ID <= 1000`, all different.
- Each node can only send to the next node clockwise.

**Follow-up:** Can you use fewer than `n²` messages in the worst case?

---
id: 12
title: Stable Matching
difficulty: Hard
tags: Nodes, Matching, Termination Detection
timeLimit: 3000
---

There are `n` proposers, `p1` to `pn`, and `n` receivers, `r1` to `rn`. Each one ranks everyone on the other side, best first, and knows only its own ranking: that ranking is its input.

Pair them up so the matching is **stable**: there's no proposer and receiver who both prefer each other to the partners they got.

Use the **Gale–Shapley** algorithm, with the proposers proposing:

- A free proposer proposes to the best receiver it hasn't proposed to yet.
- A receiver holds on to the best proposer that has proposed to it so far, and rejects the others.
- This repeats until nobody is free.

The result doesn't depend on the order the proposals happen in, which is good, because messages can arrive **in any order**.

**Every node** prints its partner: each proposer prints its receiver's number, and each receiver prints its proposer's number.

**Example 1:**

```
Input: p1 = [1,2], p2 = [1,2], r1 = [2,1], r2 = [2,1]
Output:
[p1] 2
[p2] 1
[r1] 2
[r2] 1
Explanation: Both proposers like r1 best, and r1 prefers p2. So p2 gets r1,
and p1 is rejected and gets r2.
```

**Example 2:**

```
Input: p1 = [1,2,3,4], p2 = [2,3,4,1], p3 = [3,4,1,2], p4 = [4,1,2,3],
       r1 = [2,3,4,1], r2 = [3,4,1,2], r3 = [4,1,2,3], r4 = [1,2,3,4]
Output:
[p1] 1
[p2] 2
[p3] 3
[p4] 4
[r1] 1
[r2] 2
[r3] 3
[r4] 4
Explanation: Every proposer gets its first choice, so nobody is ever rejected.
```

**Constraints:**

- `1 <= n <= 4`. Nodes after `pn` and `rn` receive nothing and print nothing.
- Each input is an ordering of `1..n`.
- Proposers can send to any receiver, and receivers to any node.

**Hint:** Nobody can see the whole matching. How does anyone know it's finished?

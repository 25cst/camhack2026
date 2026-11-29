---
id: 18
title: Stable Matching
difficulty: Hard
tags: Nodes, Matching, Termination Detection
timeLimit: 5000
---

There are `n` proposers, `p1` to `pn`, and `n` receivers, `r1` to
`rn`. Each one ranks everyone on the other side, best first, and knows
only its own ranking: that ranking is its input.

Match them in pairs so the matching is **stable**: there's no proposer
and receiver who both prefer each other to the partners they got.

Use the **Gale–Shapley** algorithm with the proposers proposing:

- A free proposer proposes to the best receiver it hasn't proposed to
  yet.
- A receiver holds on to the best proposer that has proposed to it so
  far, and rejects the others.
- This repeats until nobody is free.

The result doesn't depend on the order proposals happen in, which is
good, because messages can arrive **in any order**.

**Every node** prints its partner: each proposer prints its receiver's
number, and each receiver prints its proposer's number. The output is
`p1` to `pn`, then `r1` to `rn`.

**Example 1:**

```
Input: p1 = [1,2], p2 = [1,2], r1 = [2,1], r2 = [2,1]
Output:
2
1
2
1
Explanation: both proposers like r1 best, and r1 prefers p2. So p2 gets
r1, p1 is rejected and gets r2.
```

**Example 2:**

```
Input: p1 = [1,2,3,4], p2 = [2,3,4,1], p3 = [3,4,1,2], p4 = [4,1,2,3],
       r1 = [2,3,4,1], r2 = [3,4,1,2], r3 = [4,1,2,3], r4 = [1,2,3,4]
Output:
1
2
3
4
1
2
3
4
Explanation: every proposer gets its first choice, so nobody is ever
rejected.
```

**Constraints:**

- `1 <= n <= 4`
- Each input is a permutation of `1..n`.
- Proposers can send to any receiver, and receivers to any node.

**Hint:** nobody can see the whole matching, so how does anyone know
it's finished?

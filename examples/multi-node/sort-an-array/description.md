---
id: 10
title: Sort an Array
difficulty: Medium
tags: Nodes, Sorting, Systolic Array
---

Node `in` receives `n`, then the `n` numbers of `nums`. Print `nums`
sorted in ascending order, one per line.

Besides `in` there are eight cells, `c0` to `c7`, and each holds a
single register. A cell can only send to the next cell (`c0` to `c1`,
and so on), and `in` can only send to `c0`. Messages can arrive **in
any order**.

The output is each node's printed lines in file-name order: `c0` to
`c7`, then `in`.

**Example 1:**

```
Input: in = [4,5,2,3,1]
Output:
1
2
3
5
```

**Example 2:**

```
Input: in = [6,5,1,1,2,0,0]
Output:
0
0
1
1
2
5
```

**Constraints:**

- `1 <= n <= 8`
- `-1000 <= nums[i] <= 1000`

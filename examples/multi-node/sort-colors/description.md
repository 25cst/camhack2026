---
id: 6
title: Sort Colors
difficulty: Easy
tags: Nodes, Sorting, Addresses
---

Node `in` receives `nums`: each one is a color, `0` (red), `1` (white)
or `2` (blue). Print them sorted, so all the `0`s come first, then the
`1`s, then the `2`s.

There are four nodes: `c0.echo`, `c1.echo`, `c2.echo` and `in.echo`. As
always, the output is each node's printed lines in **file-name order**,
so everything `c0` prints comes before anything `c1` prints.

Messages between nodes can arrive in any order.

**Example 1:**

```
Input: in = [2,0,2,1,1,0]
Output:
0
0
1
1
2
2
```

**Example 2:**

```
Input: in = [2,0,1]
Output:
0
1
2
```

**Constraints:**

- `1 <= nums.length <= 300`
- `nums[i]` is `0`, `1` or `2`.
- Only `in` gets input.

**Hint:** an address is a string, so it can be built from a number:
`"node://c" .. reg .. "/"`.

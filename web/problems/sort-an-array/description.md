---
id: 8
title: Sort an Array
difficulty: Medium
tags: Nodes, Sorting, Pipeline
timeLimit: 3000
---

Given an array of integers `nums`, `print` its values in **ascending order**, one per line.

Your program receives `nums` one value per message, followed by a `0`.

Each value takes 20 bits, so a register holds at most three of them, but there can be up to eight. You can use as many nodes as you like: add files to the editor.

**Nodes:**

- Every file is a node with its own register, and every node gets its own copy of the input.
- `send "node://<name>/<value>"` puts `<value>` on the queue of the node `<name>` (its file name without `.echo`).
- Messages from other nodes always arrive after all of the input, but not always in the order they were sent.
- The output is every node's `print`s in the order they happen, so the nodes have to take turns.

**Example 1:**

```
Input: messages = [3,1,2,0]
Output:
1
2
3
```

**Example 2:**

```
Input: messages = [5,0]
Output:
5
```

**Example 3:**

```
Input: messages = [4,4,1,0]
Output:
1
4
4
Explanation: Equal values are printed once each time they appear.
```

**Constraints:**

- `1 <= nums.length <= 8`
- `1 <= nums[i] <= 10^6`

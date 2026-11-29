---
id: 7
title: Contains Duplicate
difficulty: Medium
tags: Nodes, Bit Manipulation, Sharding
timeLimit: 3000
---

Given an integer array `nums`, `print` `true` if any value appears **at least twice**, and `false` if every value is distinct.

Your program receives `nums` one value per message, followed by a `-1`.

There can be `10^5` values, so they can't all be stored. The values are small, though, so a node could remember which ones it has seen with one bit per value. That takes 128 bits, more than a register holds, but you can use as many nodes as you like: add files to the editor.

**Nodes:**

- Every file is a node with its own register, and every node gets its own copy of the input.
- `send "node://<name>/<value>"` puts `<value>` on the queue of the node `<name>` (its file name without `.echo`).
- Messages from other nodes always arrive after all of the input, but not always in the order they were sent.
- The output is every node's `print`s in the order they happen.

**Example 1:**

```
Input: messages = [1,2,3,1,-1]
Output: true
Explanation: nums = [1,2,3,1], and 1 appears twice.
```

**Example 2:**

```
Input: messages = [1,2,3,4,-1]
Output: false
```

**Example 3:**

```
Input: messages = [127,0,64,127,-1]
Output: true
```

**Constraints:**

- `1 <= nums.length <= 10^5`
- `0 <= nums[i] <= 127`
- The last message is `-1`, and no other message is.

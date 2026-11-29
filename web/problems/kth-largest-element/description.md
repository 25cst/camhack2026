---
id: 8
title: Kth Largest Element
difficulty: Medium
tags: Ping, Sorting, Selection
timeLimit: 4000
---

The first message is `k`, and the messages after it are the numbers `nums`. `print` the `k`-th largest number in `nums`.

It's the `k`-th largest in sorted order, not the `k`-th distinct number.

The echo server `https://<ms>.echo-server.siri.ws/<value>` answers with `<value>` after `<ms>` milliseconds.

**Example 1:**

```
Input: messages = [2,3,2,1,5,6,4]
Output: 5
Explanation: k = 2 and nums = [3,2,1,5,6,4]. Sorted from largest, that's 6, 5, 4, ...
```

**Example 2:**

```
Input: messages = [4,3,2,3,1,2,4,5,5,6]
Output: 4
Explanation: Sorted from largest: 6, 5, 5, 4, ...
```

**Constraints:**

- `1 <= k <= nums.length <= 30`
- `-50 <= nums[i] <= 50`

**Follow-up:** Can you do it with a single counter, without ever storing a number from `nums`?

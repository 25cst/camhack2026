---
id: 10
title: Longest Consecutive Sequence
difficulty: Medium
tags: Ping, Sorting
timeLimit: 4000
---

Your program receives a list of numbers `nums` as messages. `print` the length of the longest run of **consecutive** numbers you can make from them, like `4, 5, 6, 7`.

The numbers don't have to be next to each other in the input, and repeats don't make a run longer.

The echo server `https://<ms>.echo-server.siri.ws/<value>` answers with `<value>` after `<ms>` milliseconds.

**Example 1:**

```
Input: messages = [100,4,20,1,3,2]
Output: 4
Explanation: The longest run is 1, 2, 3, 4.
```

**Example 2:**

```
Input: messages = [0,3,7,2,5,8,4,6,0,1]
Output: 9
Explanation: 0 to 8.
```

**Example 3:**

```
Input: messages = [1,0,1,2]
Output: 3
```

**Constraints:**

- `1 <= nums.length <= 30`
- `0 <= nums[i] <= 100`

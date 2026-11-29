---
id: 3
title: Missing Number
difficulty: Easy
tags: Ping, Sorting, Counting
timeLimit: 3000
---

Your program receives `n` **distinct** numbers in the range `[0, n]`, as messages. Exactly one number in the range is missing. `print` it.

As in [Sleep Sort](/problems/sleep-sort), the echo server `https://<ms>.echo-server.siri.ws/<value>` answers with `<value>` after `<ms>` milliseconds.

**Example 1:**

```
Input: messages = [3,0,1]
Output: 2
Explanation: n = 3, so the numbers are in [0, 3]. 2 is missing.
```

**Example 2:**

```
Input: messages = [0,1]
Output: 2
Explanation: n = 2, so the numbers are in [0, 2]. 2 is missing.
```

**Example 3:**

```
Input: messages = [9,6,4,2,3,5,7,0,1]
Output: 8
```

**Constraints:**

- `1 <= n <= 30`
- `0 <= messages[i] <= n`
- All the numbers are distinct.

**Follow-up:** You don't know `n` until you've counted the messages. When can you be sure you have?

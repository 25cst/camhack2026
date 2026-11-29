---
id: 1
title: Echo
difficulty: Easy
tags: Messages, Basics
timeLimit: 2000
---

Your program will receive a stream of integer messages. For every message received, `PRINT` the **same value** on its own line.

Messages must be echoed in the order they were received.

**Example 1:**

```
Input: messages = [1,2,3]
Output:
1
2
3
Explanation: Each message is printed unchanged.
```

**Example 2:**

```
Input: messages = [42]
Output:
42
```

**Example 3:**

```
Input: messages = []
Output: (nothing)
Explanation: No messages are received, so nothing is printed.
```

**Constraints:**

- `0 <= messages.length <= 100`
- `-2^63 <= messages[i] <= 2^63 - 1`

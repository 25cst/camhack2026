---
id: 1
title: Echo
difficulty: Easy
tags: Messages, Basics
timeLimit: 2000
---

Your program will receive a stream of integer messages. For every message received, `SEND` the **same value** back to the judge.

Messages must be echoed back in the order they were received.

**Example 1:**

```
Input: messages = [1,2,3]
Output: [1,2,3]
Explanation: Each message is sent back unchanged.
```

**Example 2:**

```
Input: messages = [42]
Output: [42]
```

**Example 3:**

```
Input: messages = []
Output: []
Explanation: No messages are received, so nothing is sent.
```

**Constraints:**

- `0 <= messages.length <= 100`
- `-2^63 <= messages[i] <= 2^63 - 1`

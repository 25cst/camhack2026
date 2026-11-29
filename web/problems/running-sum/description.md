---
id: 2
title: Running Sum
difficulty: Medium
tags: Messages, Register, Prefix Sum
timeLimit: 2000
---

Your program will receive a stream of integer messages. After each message, `SEND` the **sum of all messages received so far**.

Your program has a single register `REG`, which starts at `0`.

**Example 1:**

```
Input: messages = [1,2,3,4]
Output: [1,3,6,10]
Explanation: The running sums are 1, 1+2, 1+2+3 and 1+2+3+4.
```

**Example 2:**

```
Input: messages = [5,-5,5]
Output: [5,0,5]
```

**Constraints:**

- `1 <= messages.length <= 1000`
- `-10^6 <= messages[i] <= 10^6`

**Follow-up:** Can you do it without storing more than one value?

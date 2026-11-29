---
id: 9
title: Number of Recent Calls
difficulty: Medium
tags: Ping, Sliding Window, Timers
timeLimit: 4000
---

Your program receives the times `t` of a series of calls, in increasing order. For each call, `print` how many calls happened in the window `[t - 20, t]`, including the call itself.

The window is inclusive at both ends: a call at time `t` still counts for a call at `t + 20`, but not for one at `t + 21`.

The echo server `https://<ms>.echo-server.siri.ws/<value>` answers with `<value>` after `<ms>` milliseconds.

**Example 1:**

```
Input: messages = [1,10,21,22]
Output:
1
2
3
3
Explanation:
t = 1:  [1]          -> 1
t = 10: [1, 10]      -> 2
t = 21: [1, 10, 21]  -> 3   (1 is still in [1, 21])
t = 22: [10, 21, 22] -> 3   (1 is not in [2, 22])
```

**Example 2:**

```
Input: messages = [1,2,3]
Output:
1
2
3
```

**Constraints:**

- `1 <= messages.length <= 30`
- `1 <= t <= 60`, strictly increasing.

**Follow-up:** Up to 21 calls can be in the window at once. Can you answer without remembering any of them?

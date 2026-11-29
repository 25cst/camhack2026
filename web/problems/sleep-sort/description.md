---
id: 1
title: Sleep Sort
difficulty: Easy
tags: Ping, Sorting
timeLimit: 4000
---

Your program receives a list of numbers as messages. `print` them in **ascending order**, one per line.

You only have one register, so you can't keep the list. The network can, though. The echo server

```
https://<ms>.echo-server.siri.ws/<value>
```

answers with `<value>` after `<ms>` milliseconds, and like every reply to a `send`, the answer arrives as a message in your queue.

**Example 1:**

```
Input: messages = [3,1,2]
Output:
1
2
3
```

**Example 2:**

```
Input: messages = [5,0,5,3]
Output:
0
3
5
5
Explanation: Equal numbers are printed once each.
```

**Constraints:**

- `1 <= messages.length <= 20`
- `0 <= messages[i] <= 100`

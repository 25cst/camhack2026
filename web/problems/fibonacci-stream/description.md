---
id: 3
title: Fibonacci Stream
difficulty: Hard
tags: Procedures, Recursion, Math
timeLimit: 3000
---

Your program receives exactly one message, an integer `n`. `PRINT` the first `n` [Fibonacci numbers](https://en.wikipedia.org/wiki/Fibonacci_sequence), in order.

The Fibonacci numbers are defined as:

- `F(0) = 0`, `F(1) = 1`
- `F(k) = F(k - 1) + F(k - 2)` for `k > 1`

Your program only has one register, so you will need another way to remember the previous value. Every `SEND` gets a reply that arrives as a new message, and the echo server replies with the number you send it:

```
SEND "http://echo/?value=" ++ REG
```

Replies can arrive in any order, so keep at most one request in flight.

**Example 1:**

```
Input: messages = [5]
Output:
0
1
1
2
3
```

**Example 2:**

```
Input: messages = [1]
Output:
0
```

**Constraints:**

- `1 <= n <= 90`

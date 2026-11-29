---
id: 5
title: Handshake
difficulty: Easy
tags: Nodes, Messages
---

There are two nodes, `a.echo` and `b.echo`. Node `a` receives one number
`x` and node `b` receives one number `y`. **Both** nodes must `print`
`x + y`.

A node can't see the other's input, so they have to tell each other.
`send` to the address `node://NAME/` puts the number `n` on the queue of
`NAME.echo`:

```
send "node://b/?n=" .. reg
```

A message to another node gets no reply, and arrives after a short,
random delay.

The output is everything `a` prints, then everything `b` prints.

**Example 1:**

```
Input: a = [3], b = [4]
Output:
7
7
```

**Example 2:**

```
Input: a = [-5], b = [5]
Output:
0
0
```

**Constraints:**

- `a` is `[x]` and `b` is `[y]`.
- `-10^6 <= x, y <= 10^6`

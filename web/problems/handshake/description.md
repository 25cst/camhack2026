---
id: 2
title: Handshake
difficulty: Easy
tags: Nodes, Messages
timeLimit: 3000
---

Each file is a **node**: its own program, with its own register and its own queue, and they all run at the same time. There are two nodes here, `a.echo` and `b.echo`.

Node `a` receives one number, `x`, and node `b` receives one number, `y`. **Both** nodes must `print` `x + y`.

A node can't see the other's input, so they have to tell each other. Sending to `node://NAME/VALUE` puts `VALUE` on the queue of `NAME.echo`:

```
send "node://b/" .. reg
```

A message to another node gets **no reply**.

Each line of output starts with the name of the node that printed it. Each node's lines have to come in the right order, but lines from different nodes can interleave in any order.

**Example 1:**

```
Input: a = [3], b = [4]
Output:
[a] 7
[b] 7
```

**Example 2:**

```
Input: a = [-5], b = [5]
Output:
[a] 0
[b] 0
```

**Constraints:**

- `a` is `[x]` and `b` is `[y]`.
- `-10^6 <= x, y <= 10^6`

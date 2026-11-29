---
id: 12
title: Valid Parentheses II
difficulty: Medium
tags: Nodes, Stack, Sharding
timeLimit: 3000
---

Given a string `s` containing just the characters `'('`, `')'`, `'['`, `']'`, `'{'` and `'}'`, determine if the input string is valid.

An input string is valid if:

1. Open brackets must be closed by the same type of brackets.
2. Open brackets must be closed in the correct order.
3. Every close bracket has a corresponding open bracket of the same type.

Your program receives `s` one character per message, as its ASCII code, followed by a `0` marking the end of the string:

| Character | `(` | `)` | `[` | `]` | `{` | `}` |
|---|---|---|---|---|---|---|
| Message | `40` | `41` | `91` | `93` | `123` | `125` |

After the `0`, `print` `true` if `s` is valid and `false` otherwise.

This is [Valid Parentheses](/problems/valid-parentheses) with a longer string. A valid string can now nest 100 brackets deep, and a stack that deep needs 200 bits, far more than one register. You can use as many nodes as you like: add files to the editor.

**Nodes:**

- Every file is a node with its own register. `node-0` to `node-4` (add the files you need) each get their own copy of the input; any other node gets nothing.
- The Testcase tab shows each copy as its own input (`node-0 = … to node-4 = …`). The examples below show the input once, as `node-0 = … = node-4`.
- `send "node://<name>/<value>"` puts `<value>` on the queue of the node `<name>` (its file name without `.echo`).
- Messages from other nodes always arrive after all of the input, but not always in the order they were sent.
- Each line of output starts with the node that printed it, so print the answer from `node-0`. A single file's lines have no prefix.

**Example 1:**

```
Input: node-0 = … = node-4 = [91,40,41,93,0]
Output: [node-0] true
Explanation: s = "([])"
```

**Example 2:**

```
Input: node-0 = … = node-4 = [40,93,0]
Output: [node-0] false
Explanation: s = "(]"
```

**Example 3:**

```
Input: node-0 = … = node-4 = [40,40,...,40,41,41,...,41,0]
Output: [node-0] true
Explanation: s is 100 '(' followed by 100 ')'.
```

**Constraints:**

- `1 <= s.length <= 200`
- `s` consists of parentheses only `'()[]{}'`.
- The last message is `0`, and no other message is.

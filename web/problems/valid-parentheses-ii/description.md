---
id: 9
title: Valid Parentheses II
difficulty: Hard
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

- Every file is a node with its own register, and every node gets its own copy of the input.
- `send "node://<name>/<value>"` puts `<value>` on the queue of the node `<name>` (its file name without `.echo`).
- Messages from other nodes always arrive after all of the input, but not always in the order they were sent.
- The output is every node's `print`s in the order they happen.

**Example 1:**

```
Input: messages = [91,40,41,93,0]
Output: true
Explanation: s = "([])"
```

**Example 2:**

```
Input: messages = [40,93,0]
Output: false
Explanation: s = "(]"
```

**Example 3:**

```
Input: messages = [40,40,...,40,41,41,...,41,0]
Output: true
Explanation: s is 100 '(' followed by 100 ')'.
```

**Constraints:**

- `1 <= s.length <= 200`
- `s` consists of parentheses only `'()[]{}'`.
- The last message is `0`, and no other message is.

---
id: 5
title: Valid Parentheses
difficulty: Medium
tags: Stack, Register, Bit Manipulation
timeLimit: 2000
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

Your program only has one register, so the whole stack has to fit in a single 64-bit integer.

**Example 1:**

```
Input: messages = [40,41,0]
Output: true
Explanation: s = "()"
```

**Example 2:**

```
Input: messages = [40,41,91,93,123,125,0]
Output: true
Explanation: s = "()[]{}"
```

**Example 3:**

```
Input: messages = [40,93,0]
Output: false
Explanation: s = "(]". The ')' that would close '(' is a ']' instead.
```

**Example 4:**

```
Input: messages = [91,40,41,93,0]
Output: true
Explanation: s = "([])"
```

**Constraints:**

- `1 <= s.length <= 20`
- `s` consists of parentheses only `'()[]{}'`.
- The last message is `0`, and no other message is.

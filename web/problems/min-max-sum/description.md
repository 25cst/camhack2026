---
id: 3
title: Min, Max and Sum
difficulty: Easy
tags: Nodes, Messages, Register
timeLimit: 3000
---

Your program receives a stream of positive integers followed by a `0`. `print` the **smallest** value, the **largest** value and the **sum** of the values, in that order, one per line.

One register can't hold all three: the smallest and largest values take 30 bits each, and the sum can take 47. So the starter code has three nodes, `min`, `max` and `sum`, and each one can keep track of one answer.

**Nodes:**

- Every file is a node with its own register. `min`, `max` and `sum` each get their own copy of the input.
- The Testcase tab shows each copy as its own input (`min = …, max = … and sum = …`). The examples below show the input once, as `min = max = sum`.
- `send "node://<name>/<value>"` puts `<value>` on the queue of the node `<name>` (its file name without `.echo`).
- Messages from other nodes always arrive after all of the input, but not always in the order they were sent.
- Each line of output starts with the node that printed it. Each node's lines must be in order, but lines from different nodes can come in any order.

**Example 1:**

```
Input: min = max = sum = [5,3,9,1,0]
Output:
[min] 1
[max] 9
[sum] 18
```

**Example 2:**

```
Input: min = max = sum = [7,0]
Output:
[min] 7
[max] 7
[sum] 7
Explanation: With one value, it is the smallest, the largest and the sum.
```

**Constraints:**

- `1 <= n <= 10^5`, where `n` is the number of values before the `0`.
- `1 <= value <= 10^9`

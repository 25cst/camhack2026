---
id: 7
title: Guess Number Higher or Lower
difficulty: Easy
tags: Nodes, Binary Search
timeLimit: 3000
---

Two players. `picker` thinks of a number `pick` between `1` and `n`, and `guesser` has to find it. Each player only has its own input: `guesser` receives `n`, and `picker` receives `pick`.

`guesser` asks by sending a number to `picker` (`node://picker/VALUE`). `picker` answers every guess by sending back:

- `-1` if the guess is higher than `pick`
- `1` if the guess is lower than `pick`
- `0` if the guess is `pick`

Both players print:

- `guesser` prints `pick` once it has found it.
- `picker` prints how many guesses it was asked.

To keep the count the same for everyone, always guess the middle of the range that's left: `lo + (hi - lo) / 2`, starting from `lo = 1` and `hi = n`.

**Example 1:**

```
Input: guesser = [10], picker = [6]
Output:
[guesser] 6
[picker] 3
Explanation: The guesses are 5 (too low), 8 (too high), then 6.
```

**Example 2:**

```
Input: guesser = [1], picker = [1]
Output:
[guesser] 1
[picker] 1
```

**Constraints:**

- `1 <= pick <= n <= 10^8`
- `guesser` and `picker` can only send to each other.

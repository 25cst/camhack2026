---
id: 17
title: Parallel Courses III
difficulty: Medium
tags: Nodes, Topological Sort, Dataflow
timeLimit: 5000
---

There are `n` courses, labelled `1` to `n`, and each is a node, `c<i>`.
Course `i` takes `time[i]` months. A relation `[a, b]` means course `a`
must be finished before course `b` can start. Any number of courses can
run at once.

**Every course** must print the month it finishes, if it starts as soon
as all its prerequisites are done.

Course `i` receives `time[i]`, then the labels of the courses it
requires, then `0`. **A course doesn't know which courses require it.**
Messages can arrive in any order.

**Example 1:**

```
Input: n = 3, relations = [[1,3],[2,3]], time = [3,2,5]
       (c1 = [3,0], c2 = [2,0], c3 = [5,1,2,0])
Output:
3
2
8
Explanation: courses 1 and 2 start at month 0 and finish at months 3
and 2. Course 3 starts once both are done, at month 3, and finishes at
month 8.
```

**Example 2:**

```
Input: n = 5, relations = [[1,5],[2,5],[3,5],[3,4],[4,5]], time = [1,2,3,4,5]
       (c1 = [1,0], c2 = [2,0], c3 = [3,0], c4 = [4,3,0], c5 = [5,1,2,3,4,0])
Output:
1
2
3
7
12
```

**Constraints:**

- `1 <= n <= 8`
- `1 <= time[i] <= 1000`
- The relations have no cycles, and no relation appears twice.

The whole program takes as long as the largest number printed, which is
LeetCode's answer.

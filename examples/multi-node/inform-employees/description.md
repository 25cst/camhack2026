---
id: 15
title: Time Needed to Inform All Employees
difficulty: Medium
tags: Nodes, Tree, Broadcast
timeLimit: 5000
---

A company has `n` employees, with IDs `0` to `n - 1`. Each employee is a
node, `e<i>`. Employee `i`'s direct manager is `manager[i]`, and the
head of the company has `manager[headID] = -1`.

The head has urgent news. Every manager passes it on to their direct
reports, which takes them `informTime[i]` minutes, and the reports then
pass it on to theirs.

**Every employee** must print the minute they hear the news. The head
hears it at minute `0`.

Employee `i` receives `manager[i]`, then `informTime[i]`, and nothing
else: **a manager doesn't know who reports to them.** Messages can
arrive in any order.

**Example 1:**

```
Input: n = 1, headID = 0, manager = [-1], informTime = [0]
       (e0 = [-1,0])
Output:
0
```

**Example 2:**

```
Input: n = 6, headID = 2, manager = [2,2,-1,2,2,2], informTime = [0,0,1,0,0,0]
       (e0 = [2,0], e1 = [2,0], e2 = [-1,1], e3 = [2,0], e4 = [2,0], e5 = [2,0])
Output:
1
1
0
1
1
1
Explanation: the head, employee 2, tells everyone else, which takes 1
minute.
```

**Constraints:**

- `1 <= n <= 8`
- `0 <= informTime[i] <= 1000`, and `informTime[i] == 0` if employee
  `i` has no reports.
- The managers form a tree rooted at the head.

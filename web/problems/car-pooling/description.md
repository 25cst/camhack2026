---
id: 11
title: Car Pooling
difficulty: Medium
tags: Ping, Simulation, Sweep Line
timeLimit: 4000
---

A car with `capacity` empty seats drives east and never turns back. Each trip `[numPassengers, from, to]` picks up `numPassengers` people at kilometre `from` and drops them off at kilometre `to`.

`print` `true` if the car can take every trip without ever carrying more than `capacity` people, and `false` otherwise. People who get off at a kilometre free their seats for people who get on at the same kilometre.

The first message is `capacity`. The messages after it are the trips, three numbers each: `numPassengers`, `from`, `to`.

The echo server `https://<ms>.echo-server.siri.ws/<value>` answers with `<value>` after `<ms>` milliseconds.

**Example 1:**

```
Input: messages = [4,2,1,5,3,3,7]
Output: false
Explanation: capacity = 4, trips = [[2,1,5],[3,3,7]]. Between kilometres 3 and 5 there are 5 people.
```

**Example 2:**

```
Input: messages = [5,2,1,5,3,3,7]
Output: true
```

**Example 3:**

```
Input: messages = [3,2,1,5,3,5,7]
Output: true
Explanation: The first 2 people get off at 5 just as the other 3 get on.
```

**Constraints:**

- `1 <= trips <= 20`
- `1 <= numPassengers <= 100`
- `0 <= from < to <= 50`
- `1 <= capacity <= 1000`

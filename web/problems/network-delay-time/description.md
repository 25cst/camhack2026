---
id: 11
title: Network Delay Time
difficulty: Hard
tags: Nodes, Ping, Graph, Shortest Path
timeLimit: 4000
---

A network has `n` nodes, labelled `1` to `n`, and each one is a node here, `n1` to `nn`. The edges are directed: an edge `u -> v` with weight `w` means a signal takes `w` time units to get from `u` to `v`.

A signal starts at node `k`. **Every node** must print the time the signal first reaches it, or `-1` if it never does. Node `k` prints `0`.

Node `u` receives `1` if it is `k` and `0` otherwise, then its outgoing edges as pairs `v, w`, then `0`. A node knows nothing else about the graph.

The echo server `https://<ms>.echo-server.siri.ws/<value>` answers with `<value>` after `<ms>` milliseconds, and `node://nV/VALUE` puts `VALUE` on node `nV`'s queue.

**Example 1:**

```
Input: n1 = [0,0], n2 = [1,1,1,3,1,0], n3 = [0,4,1,0], n4 = [0,0]
       (n = 4, k = 2, edges = [[2,1,1],[2,3,1],[3,4,1]])
Output:
[n1] 1
[n2] 0
[n3] 1
[n4] 2
```

**Example 2:**

```
Input: n1 = [0,2,1,0], n2 = [1,0]
       (n = 2, k = 2, edges = [[1,2,1]])
Output:
[n1] -1
[n2] 0
Explanation: Nothing leads from node 2 to node 1.
```

**Constraints:**

- `1 <= n <= 8`. Nodes after `nn` receive nothing and print nothing.
- Each node has at most `4` outgoing edges, with no two going to the same node.
- `1 <= w <= 9`
- `u != v`

The largest number printed, unless there's a `-1`, is how long the whole network takes to hear the signal.

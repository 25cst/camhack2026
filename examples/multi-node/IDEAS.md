# Multi-node problem ideas

A brainstorm, less concrete than the problems in this folder (see
`README.md`). B2, B3, C2, C3 and C5 have since become
`prime-sieve`, `sort-an-array`, `leader-election`, `find-the-winner` and
`count-nodes`.

Problems for the "files are nodes" model on `sirius/vibecode-leetcode-ui`.
Each file is a node with one register and its own queue. Nodes talk with
`send`, and the output is each file's printed lines in file-name order.

## Assumed model

None of this exists yet (`network.ts` has a TODO for it). These problems
assume:

- `send "node://NAME/?n=X"` puts `X` on the queue of `NAME.echo`, after a
  random delay. Delivery is **unordered** unless a problem says otherwise.
- Messages are bare integers, so a node can't tell who sent a message or
  what kind it is unless the number encodes that.
- Nodes run concurrently. A case ends when every queue is empty and nothing
  is in flight.
- The output is each file's prints concatenated in file-name order.

Some things follow from this and show up in almost every problem below:

1. **File order is an output channel.** A node can print whenever it's
   sure of its answer, and the judge still sees lines in file order. "Node
   `i` prints the `i`-th answer" problems come out deterministic for free:
   sorting, prefix sums, BFS distances.
2. **Nodes are memory.** A node holds one register, so the only way to
   store more is to use more nodes. The number of nodes is a natural score.
3. **There's no end-of-input hook, so every node does termination
   detection.** A node has to know it has seen everything before it prints.
   That is the central problem of distributed computing, which is good,
   but it sets a floor on difficulty. Easy problems should tell nodes up
   front how many messages to expect.
4. **Sentinels overtake data.** "Send the items, then `END`" breaks,
   because `END` can arrive first. The fix is to send a count instead
   ("you should have 7"). This lesson comes up again and again, so it's
   worth an early easy problem.

## Problems

Difficulty is relative to the existing set (Echo, Running Sum, Half
Adder). **Needs** refers to the [infrastructure list](#infrastructure)
at the end.

### Series A: circuits (extends Half Adder and its diagram)

#### A1. Ripple Counter (Easy)

Files `bit-0` .. `bit-3` are T flip-flops. `bit-0` receives `k` pulses.
A bit toggles on each pulse and sends a pulse to the next bit when it
flips from 1 to 0. Each bit prints its final value (LSB first).

- Bit `j` receives `floor(k / 2^j)` pulses whatever the delivery order,
  so the final state is order-independent and the only puzzle is when to
  print. The intended fix is a count: input is `[k, 1, 1, ...]`, and each
  bit sends the next one how many pulses to expect.
- Diagram: four flip-flop boxes with lit outputs.
- **Needs:** 1, 3.

#### A2. Ripple-Carry Adder (Easy)

Files `fa-0` .. `fa-3` are full adders. `fa-i` gets bits `a_i` and `b_i`.
The carry has to travel from node to node. Each adder prints its sum bit,
and `fa-3` also prints the carry out.

- This is the first problem where a node has to wait for a neighbour.
  There's only one carry in flight at a time, so reordering can't hurt
  yet.
- Follow-up: score by **critical-path hops**. Carry-lookahead (each adder
  also sends generate/propagate bits to a lookahead node) beats the 4-hop
  ripple.
- Diagram: the carry visibly rippling.
- **Needs:** 1, 3. Optionally 7 for the follow-up score.

#### A3. Sorting Network (Hard, open-ended)

Each `c-*.echo` is a comparator. It receives two numbers and sends the
smaller to one target and the larger to another, and the player wires
them by choosing the targets. Fixed files `out-0` .. `out-n` just
`print recv`. Sort `n` inputs.

- A comparator never needs to know which input is which: min and max
  don't care about order. It does need an "empty" sentinel in its
  register.
- Score: comparator count and depth, with known optimal targets.
  Size: 4 → 5, 5 → 9, 6 → 12, 7 → 16, 8 → 19. Depth: 4 → 3, 5 → 5,
  6 → 5, 7 → 6, 8 → 6. Matching the n = 5 or n = 6 optimum is a real
  puzzle, and the targets are a ready-made leaderboard.
- Diagram: the network drawn as Knuth diagrams (horizontal wires,
  vertical comparators), generated from the files' `send` targets.
- **Needs:** 1, 3, 6 to check node count and the "comparators only"
  rule.

### Series B: pipelines and systolic arrays

#### B1. Assembly Line (Easy to Medium)

`in → stage-1 (+1) → stage-2 (*2) → out`, where `out` prints. The output
has to be in input order.

- The naive pipeline scrambles the order, because the network reorders.
  `out` has one register and can't buffer and re-sort. The fixes:
  stop-and-wait, where `in` waits for `out`'s ack; a credit window; or
  `out` re-sending early arrivals to itself (trick 6, delay-line memory).
- Score: wall time or hops. Stop-and-wait is correct but slow, and a
  window of `w` is about `w` times faster.
- **Needs:** 1, 3.

#### B2. Prime Sieve Pipeline (Medium)

This is the classic CSP sieve (Hoare, McIlroy). `gen` emits `2..N`. Each
filter `f-0` .. `f-7` takes its first arrival as its prime, prints it,
and forwards every non-multiple to the next filter. The output is the
primes in order, for free, because `f-0` prints 2, `f-1` prints 3, and
so on.

- There's no termination problem, since a filter prints exactly once on
  its first arrival. All the difficulty is ordering: the first arrival
  has to be the smallest survivor. That takes flow control, either an
  end-to-end ack per number or a per-hop ack, which pipelines.
- Constraints: `N <= 22`, so 8 filters are enough.
- This is the best showcase of the model: one prime per register, and
  the chain of nodes *is* the data structure.
- **Needs:** 1, 3.

#### B3. Systolic Sort (Medium)

`n` values stream into `cell-0`. Each cell keeps the minimum of
everything it has seen and forwards the rest to the next cell. Each cell
prints its value, so file order gives sorted output.

- This is order-independent. `cell-0` ends with the global minimum
  whatever order things arrive in, `cell-1` receives exactly the other
  `n - 1` values, and so on down the line. The only puzzle is knowing
  when you're done: cell `i` expects `n - i` values, so pass `n` along
  rather than an `END`.
- Pairs with B4 as "insert" against "exchange".
- **Needs:** 1, 3.

#### B4. Odd-Even Transposition Sort (Medium to Hard)

Each of `n` nodes starts with one value. In round `r`, pairs
`(i, i+1)` with `i ≡ r (mod 2)` compare and swap. After `n` rounds,
every node prints its value.

- This teaches **lockstep rounds over an asynchronous network**. A node
  can be at most one round ahead of a neighbour, so tag messages with
  round parity and keep at most one early message per side in the
  register (synchronizer α).
- **Needs:** 1, 3, 4.

#### B5. Systolic Matrix Multiply (Hard)

A 3x3 grid of cells. Rows of `A` enter from the left and columns of `B`
from the top, and each cell accumulates `c_ij` and forwards `a` right
and `b` down. Cells print `C` in row-major file order (`c-00` .. `c-22`).

- The textbook version relies on timing skew. Here nothing arrives on
  time, so a cell has to pair `a_ik` with `b_kj` by tagging `k`, holding
  the accumulator and at most one unmatched value in one register.
- Diagram: a grid that lights up as values flow through it.
- **Needs:** 1, 3, 4 (`right` and `down`).

### Series C: rings and graphs (classic distributed algorithms)

#### C1. Pass the Sum (Easy)

A ring of 5 nodes, each with a number. Every node prints the total, and
a node may only send to `next`.

- This introduces `node://` and the ring. The optimum is `2n - 1`
  messages: `n` to collect the total and `n - 1` to broadcast it.
- **Needs:** 1, 3, 4.

#### C2. Leader Election (Medium to Hard)

A ring of `n` nodes with unique IDs from the input. Every node prints the
largest ID. **Every file must be identical**, and IDs arrive as input.

- Without the symmetry rule, node 0 just collects the IDs (C1). With it,
  you get real election algorithms. Chang–Roberts takes O(n²) messages
  in the worst case. Hirschberg–Sinclair (bidirectional) and Peterson
  (unidirectional) take O(n log n).
- Test cases should include the Chang–Roberts worst case, with IDs
  decreasing along the direction of travel. Score: message count.
- **Needs:** 1, 3, 4 (relative `next`/`prev`, which identical code
  requires), 6 (identical-files check).

#### C3. Josephus Ring (Medium)

`n` nodes in a ring pass a token. Every `k`-th holder is eliminated.
Each node prints the round it was eliminated in, and the survivor prints
`0`.

- Eliminated nodes either relay as zombies (simple, but each extra hop
  counts) or splice themselves out by telling their predecessor a new
  successor. That uses computed addresses, `"node://node-" .. x`, so the
  register holds a pointer.
- LeetCode 1823, but here the circle really is made of nodes.
- **Needs:** 1, 3. Computed addresses work with plain string concat.

#### C4. Spread the News (Easy) and Hop Distance (Hard)

**Easy:** the graph is a tree (LeetCode 1376 shape). The root
broadcasts, and each node prints its depth. Every node has exactly one
path from the root, so it prints on its first and only arrival.

**Hard:** the same graph with cycles. The first arrival is no longer the
shortest path, so a node may need to update its distance. It also has to
know when the flood is over, which takes Dijkstra–Scholten-style acks up
a dynamic tree.

- The pair teaches *why* termination detection exists.
- Diagram: the graph, with nodes coloured by their current distance.
- **Needs:** 1, 3, 4. Neighbours can come from the topology or as input.

#### C5. Count the Nodes (Hard)

An unknown connected graph. Each node's input is its list of neighbour
indices, and every node prints `n`.

- Echo algorithm (PIF). The first message a node receives makes the
  sender its parent. It answers every other neighbour with 0, and once
  all its children have answered it reports its subtree size to its
  parent. Then the total is broadcast back down the tree.
- The neighbour list, parent, pending count and subtotal all have to
  fit in one register.
- **Needs:** 1, 3.

#### C6. Reliable Delivery (Medium to Hard)

`sender` has a sequence and has to get it to `receiver`, but only
through a problem-provided `http://channel/?to=receiver&n=X`. The
channel drops about 30% of messages, duplicates some, and reorders
freely. `receiver` prints each value exactly once, in order.

- Alternating-bit protocol, then Go-Back-N or selective repeat for
  speed.
- There are no timers, so a retransmit timeout is a self-ping through
  the fake network. The ping's reply is the "tick".
- The output is deterministic even though the channel is random, which
  is a satisfying property to test.
- **Needs:** 1, 3, 5.

#### C7. Byzantine Generals (Hard)

Four generals, one of whom may be a traitor. The traitor is a
**problem-provided node** with a scripted per-case strategy. The loyal
generals run OM(1) and each prints its decision.

- Test cases cover the traitor as commander and as a lieutenant, with
  different lies.
- Check with a validator rather than a fixed expected output: the loyal
  generals agree, and if the commander is loyal they follow it.
- **Needs:** 1, 3, 5, 6.

### Series D: data-parallel (Distributed Code Jam style)

Input is sharded across worker nodes, and the score is messages or
critical-path hops.

#### D1. Word Count / MapReduce (Medium)

Three mappers each get a shard of word IDs `0..3`. Reducers `r-0` ..
`r-3` each own one ID and print its count.

- This is B3's lesson at scale. Each mapper finishes by telling every
  reducer how many items it sent it. A reducer prints once all three
  counts have arrived and add up to what it received.
- **Needs:** 1, 3.

#### D2. Distributed Majority (Medium)

LeetCode 169 sharded across 4 nodes. Print the majority element, or
`-1` if there is none.

- Each shard reduces to a Boyer–Moore `(candidate, count)` pair. Pairs
  merge in a tree, but the result is only a candidate. A second phase
  broadcasts it and adds up exact counts from each shard.
- Links to the existing `leetcode/0169_majority_element.echo`.
- **Needs:** 1, 3.

#### D3. Parallel Prefix Sum (Medium, optimization)

Each of 8 nodes holds `x_i` and prints `x_0 + ... + x_i`.

- The chain is trivial and takes 7 hops. Hillis–Steele or Blelloch
  takes `log n` rounds. Score: critical-path hops.
- Rounds need tags, because a round-2 message can arrive before a
  round-1 one.
- **Needs:** 1, 3, 7.

#### D4. List Ranking (Hard)

Node `i` knows only its successor `succ[i]` from the input. Each node
prints its distance to the tail.

- Pointer jumping (Wyllie): every round, each node asks its successor
  for `(succ, rank)` and adds. It uses computed addresses and
  request/response messages that carry a return address, and takes
  O(log n) rounds instead of O(n).
- **Needs:** 1, 3, 7.

### Series E: cellular automata (diagram showpieces)

#### E1. Rule 110 Ring (Medium)

8 cells on a ring, each holding one bit. Run `G` generations and have
each cell print its final bit, which gives the row in file order.

- Same synchronizer as B4: a neighbour is at most one generation ahead,
  so a cell buffers one early bit per side, tagged with generation
  parity. Rule 110 is Turing-complete, which is a fun aside about the
  language.
- **Needs:** 1, 3, 4.

#### E2. Game of Life Torus (Hard)

A 4x4 torus, the same idea with 8 neighbours. A cell counts its live
neighbours per generation, with two counters (current and next
generation) packed into the register.

- **Needs:** 1, 3, 4.

### Series F: open-ended

#### F1. Collatz Farm

A master and `w` workers. Find the longest Collatz chain below `N`. Each
step costs a network round trip (a self-send), so more workers really
are faster. Score: wall time on a fixed node budget, or "fewest nodes
under a time limit". Builds on `invented/collatz_threads.echo`.

#### Further ideas, not fleshed out

- **Count the Money** (Chandy–Lamport or Lai–Yang snapshot). Nodes keep
  passing money around, and the program has to report the total without
  stopping the transfers. To stop players from simply halting, a problem
  server needs to drive the transfers.
- **Shared Printer** (token-ring mutex or Ricart–Agrawala). Each node
  prints a 3-line block through a problem-provided printer, and blocks
  mustn't interleave. Needs a checker that accepts any order of whole
  blocks.
- **Dining Philosophers**, judged the same way.
- **Feedback amplifiers.** A ring of nodes passes a value round `k`
  times, transforming it each time, which tests looping through the ring.

## Infrastructure

What the problems above need, roughly in order of how many need it.

1. **`node://NAME` delivery between concurrent nodes.** Everything needs
   this. Today `wasm.ts` runs the nodes one after another.

   Decided: a `node://` send gets **no reply**. A sender identifies
   itself, if it needs to, in the high bits of the message.

2. **A way to measure the score.** Wall time is noisy under random
   latency. A better metric is **critical-path hops**: each delivery
   stamps the message with `max(sender's depth) + 1`, and the runner
   reports the largest stamp. Message count and node count are easy to
   report.

3. **Per-node inputs.** Decided: `tests.json` params are named after
   nodes, `"inputs": { "node-0": "[3,1]", "node-1": "[4]" }`, and each
   list goes only to that node. Today every node gets the whole
   `messages` array.

4. **Topology and relative addresses.** `node://next`, `prev`, `left`,
   `right`, `up` and `down`, resolved by the router from the problem's
   topology. Any `node://` request off an allowed edge fails. This lets
   identical files be a rule (C2) and stops ring problems from being
   cheated with direct sends.

5. **Problem-provided nodes and servers.** These are a lossy channel, a
   traitor or a generator: local servers like the diagram, but able to
   deliver messages into node queues on their own schedule. The diagram
   script's `onRequest` is nearly this already; it would need a
   `deliver(node, value)` callback and timers.

6. **Custom checkers.** For problems where the output isn't unique
   (Byzantine Generals, Shared Printer), or with rules about the code
   itself: identical files, comparator-only nodes, a node budget.

7. **Optional per-problem FIFO channels.** Most classic algorithms
   (Chandy–Lamport, simple pipelines) assume FIFO links. Making FIFO a
   per-problem switch lets easy problems use it and harder ones take it
   away.

A suggested first batch needs only 1 and 3: **A1 Ripple Counter, A2
Ripple-Carry Adder, B2 Prime Sieve Pipeline, B3 Systolic Sort, C3
Josephus Ring, D1 Word Count.** It covers waiting on a neighbour, flow
control, counts instead of sentinels, and computed addresses. Two of the
six reuse the half-adder diagram.

## Inspiration

- Nancy Lynch, *Distributed Algorithms* (1996): election, synchronizers,
  echo and PIF, Byzantine agreement.
- Google's Distributed Code Jam (2015–2018): sharded-input problems
  scored on message volume.
- Advent of Code 2019, days 7 and 23: amplifiers in a feedback loop and
  a network of 50 machines.
- Knuth, *TAOCP* vol. 3 §5.3.4: optimal sorting network sizes.
- Hoare, *Communicating Sequential Processes* (1978): the prime sieve
  pipeline.
- Puzzle games where many small nodes cooperate (the TIS-100 genre), as
  a model for scoring by cycles, nodes and instructions. This is
  inspiration for the scoring, not puzzles to copy.

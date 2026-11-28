# How each program works

This file explains every program in `examples/`: the idea, how the
register is laid out, and why the program is still correct when the
network reorders messages. Short reference tables are in `README.md`.

- [Common shape](#common-shape)
- [Basics](#basics): FizzBuzz, bubble sort
- [LeetCode](#leetcode): 9, 20, 70, 121, 136, 169
- [Invented](#invented): prime sieve, Collatz threads
- [Ping programs](#ping-programs): radix sort, 64, 215, 743, 933, 1094
- [More ping algorithms](#more-ping-algorithms)

---

## Common shape

Most programs share one skeleton, so it's worth understanding once:

```
on_message:
    reg = recv() * MSG + reg      // 1. merge: message on top, state below
    if <message isn't for us> {
        send(ECHO .. MSGV)        // 2. put it back on the wire
        reg = reg & STATE         // 3. drop the message, keep the state
    } else {
        ...                       // 4. update: sends first, then rebuild reg
    }
```

- **Merge.** `recv()` consumes its value and there is only one register.
  The only way to see the state and the message at the same time is to
  pack them into one word. `MSG` is a power of two above every state bit.
- **Field views.** `const J = reg / JPOS & 255` reads a field. The const
  is a textual macro, so `J` always means "the J bits of whatever reg
  holds right now". Inside one statement that's the merged word.
- **Statement order.** Every send that depends on the message must come
  before the `reg = ...` that discards it.
- **Halting.** The program stops when nothing is in flight, so "halt"
  means "stop re-sending". Every send produces a reply that something
  must consume, prints included.

---

## Basics

### `fizzbuzz.echo`

**Idea.** The loop counter lives on the wire, not in the register.
`on_start` sends `1`. Each `on_message` receives `n`, prints the right
word, and sets the print's echo to `n + 1`. The print reply *is* the next
iteration.

**State.** None between messages. `reg` only holds the current `n`.

**Stopping.** The echo value is `(reg + 1) * (reg < 100)`. That's a
branchless select which becomes `0` after 100, and `0` means stop. The
whole body sits inside `if reg > 0` because there's no `return`. The
first version lacked that guard, and since `0 mod 15 == 0` it printed
FizzBuzz forever.

**Why reordering can't hurt.** Exactly one message is ever in flight.

**Cost.** 101 requests.

### `bubble_sort.echo`

**Idea.** The array lives on the wire as cells `index * 65536 + value`,
bouncing off the echo server. A pass carries the running maximum in the
register and walks positions `0, 1, ..., END`. At each position it waits
for that cell, drops the smaller of (held, cell) back into slot `J - 1`,
and keeps the larger. At the end of a pass the max settles in slot `END`
and `END` shrinks by one.

**Finding a cell.** Receive messages until the tag matches `J`, re-sending
every one that doesn't (delay-line memory). Replies arrive in any order,
so the tag is the only reliable address.

**Register layout:**

| bits    | field     | meaning                        |
| ------- | --------- | ------------------------------ |
| 0..15   | `HELD`    | value in hand                  |
| 16..23  | `J`       | index being waited for         |
| 24..31  | `END`     | last unsorted index            |
| 32      | `HOLDING` | `HELD` is valid                |
| 33      | `MODE`    | 0 = sorting, 1 = printing      |
| 34..    | message   | only during `on_message`       |

**Printing in order.** Two prints in flight can come back swapped. After
printing cell `k` the program waits for tag `255`, a tag no cell uses.
The print's reply is exactly that tag, carrying `k + 1` as its value, so
the ack both unblocks the program and tells it which cell to print next.
Cells are consumed as they're printed, so the wire empties and the
program halts.

**Cost.** 284 requests for 8 elements. Each lookup costs O(n) re-sends,
so the total is O(n³) requests.

---

## LeetCode

### `leetcode/0070_climbing_stairs.echo`

**Idea.** Fibonacci with no network memory. `climb` invokes itself as its
last statement. The executor pushes the body onto its own stack, so this
is a loop that uses constant space. State `(A, B, K)` is three 24/24/16-bit
fields, and one step is
`reg = B + (A + B) * BPOS + (K - 1) * KPOS`.

**Limits.** `B < 2^24` means `n <= 35`.

**Cost.** One request, the print.

### `leetcode/0009_palindrome_number.echo`

**Idea.** The standard "reverse half the digits" loop, done in the
register. `X` (remaining digits) and `REV` (reversed half) are packed. A
loop step moves the last digit of `X` onto `REV`:
`reg = (REV * 10 + LAST) * REVPOS + X / 10`, where
`LAST = X - X / 10 * 10` stands in for the missing `%`. Stop when
`X <= REV`. It's a palindrome if `X == REV` (even length) or
`X == REV / 10` (odd length).

**Special cases.** Negatives, and numbers ending in 0 (other than 0
itself), are rejected up front.

### `leetcode/0136_single_number.echo`

**Idea.** XOR all the values. XOR is commutative, so arrival order is
irrelevant and the inputs need no tags. One statement does everything:

```
reg = (reg + COUNT) ^ recv()
```

The counter sits at bit 32 and the values in bits 0..31, so `+ COUNT` and
`^ x` touch disjoint bits. When the count reaches `N`, print the low
bits.

**The print reply.** It comes back as `0`. XOR with 0 changes nothing,
and the count is now `N + 1`, so the reply is absorbed for free.

### `leetcode/0169_majority_element.echo`

**Idea.** Boyer-Moore voting: keep a candidate and a counter. A matching
value increments the counter, a different one decrements it, and when
the counter is 0 the next value becomes the candidate. A strict majority
survives regardless of order, so again no tags are needed. This program
uses the merge pattern, because the update must compare the candidate
with the message.

**Layout.** `CAND` 0..15, `CNT` 16..31, `SEEN` 32..39, message at 2^40.

### `leetcode/0121_best_time_to_buy_and_sell_stock.echo`

**Idea.** Order matters here: you must buy before you sell. Prices are
tagged cells consumed strictly in day order using the bubble-sort lookup.
On consuming day `I`:

```
BEST = max(BEST, P - MINP)
MINP = min(MINP, P)
I    = I + 1
```

Both updates are branchless selects inside one `reg = ...`.

**The print reply.** It's addressed to the program's future self. After
day `N - 1` the program waits for tag `N`, and the reply is
`N * CELL + 0`, so it's consumed instead of circulating forever. Without
this the reply's tag would never match and it would bounce indefinitely.

### `leetcode/0020_valid_parentheses.echo`

**Idea.** A stack of brackets fits in the register as base-4 digits:
`push c` is `s * 4 + c`, `top` is `s & 3`, and `pop` is `s / 4`. Openers
are 1..3 and closers 5..7, so `closer - 4` is its matching opener. Digits
are never 0, so an empty stack (`s == 0`) can't match any closer. That
case needs no separate check.

**Input.** A tagged cell per character, consumed in index order.

**Early exit.** On a mismatch it prints `false` and sets `DEAD`, which
swallows every remaining message, so the wire drains and the program
halts. At the end it prints `STACK == 0`.

**Limits.** 16 levels of nesting. Deeper stacks overflow into `I`.

---

## Invented

### `invented/prime_sieve.echo`

**Idea.** The wire is a set. Candidates 2..N bounce off the echo server
in no particular order. Each pass is the sieve step for one prime `P`:

1. receive every candidate;
2. drop multiples of `P`, re-send the rest;
3. track the smallest survivor.

That survivor is the next prime. It's printed and becomes the next `P`.
The first pass uses `P = 2047`, which divides nothing, purely to find
the minimum (2).

**Why the epoch bit.** The obvious version counts "process `LEFT`
messages per pass", which is wrong under reordering. A survivor re-sent
early in a pass can come back before the pass ends and be counted again
in place of a candidate that hasn't been checked. That candidate then
skips a prime's test. This version only works if replies arrive in the
order they were sent, and prints composites otherwise.

The fix is one bit per message (`x * 2 + epoch`). A message from the
next epoch is put back untouched, and `LEFT` counts only current-epoch
messages.

**The print reply.** It's `0` in the next epoch. `0` is a multiple of
every prime, so the next pass deletes it without special-casing.
`SURV + 1` accounts for it.

**Cost.** About 1600 requests for N = 100.

### `invented/collatz_threads.echo`

**Idea.** Every message in flight is a thread with its own state
`(START, STEPS, CUR)`. `on_message` is the scheduler: whichever thread
the network delivers runs one step and yields by re-sending itself. The
step is branchless:

```
next = ODD * (3 * CUR + 1) + (1 - ODD) * (CUR / 2)
```

The register is the only shared memory: the best `(steps, start)` so far
and the number of live threads.

**Determinism.** Threads interleave arbitrarily, but the answer depends
only on the fold over finished threads. That fold is a max with a
tie-break on smaller start, which is commutative.

**Limits.** N = 300 so the message fits in 31 bits. The peak value
reached is 13120.

---

## Ping programs

These assume a ping farm where `http://localhost:9000+t/...` replies
after `t` ms (t = 0..999), as a stand-in for URLs with different pings.
Timing is the whole point: they rely on replies arriving in order of
send time plus latency.

### `ping/0215_kth_largest.echo`

The warm-up: reversed sleep sort. Value `v` sleeps `(MAX - v) * UNIT`, so
the largest arrives first and the k-th arrival is the answer. The
register only counts arrivals.

This is the basic ping primitive. **First arrival is min, k-th arrival is
the k-th order statistic, and you never hold two values at once.**
That's useful in a one-register machine: comparing two numbers normally
needs both in the register, but a race compares them for you.

### `ping/radix_sleep_sort.echo`

**Idea.** LSD radix sort, base 10, with each digit pass done as a sleep
sort. Element `x` is sent to server `9000 + (digit + 1) * L`, so replies
come back grouped by digit.

**The catch.** LSD needs each pass to be stable, so ties within a digit
must keep the previous pass's order. They do if the whole pass is
*released* within a window shorter than `L`, in the previous order. The
naive approach forwards each reply straight into the next pass. Those
replies are spread over about `10 L`, so the next pass needs buckets
`10x` wider, then `100x`, and the result is just a sleep sort on the full
value.

**Time compaction.** Each message carries its release rank `R`. When an
element returns from its digit server, the program knows exactly when it
was released (`s0 + R * SPACE`) and how long it slept
(`(digit + 1) * L`). The arrival counter gives its new rank. One extra
hop with a computed ping:

```
C - R * SPACE - (digit + 1) * L + new_rank * SPACE
```

lands it at `s0 + C + new_rank * SPACE`. The next pass is released in
sorted order, `SPACE` ms apart, in an `N * SPACE` window again.

**Cost.** Two requests per element per pass, with no lookups and no
busy loops. That's 56 requests for 8 elements over 3 passes. The bubble
sort used 284 for the same `n`.

**Fragility.** There's no clock, so delays are computed from *ideal*
times and jitter accumulates over every hop. `SPACE` is the timing
slack, so it must comfortably exceed the jitter summed over every hop.
The 999 ms ceiling of the farm forces a trade-off
between slack and size:

```
N * SPACE < L        10 * L + N * SPACE < C < 1000
```

### `ping/0743_network_delay_time.echo`

**Idea.** Dijkstra where the network is the priority queue. An edge of
weight `w` is a ping of `w * UNIT`. A node fires on its first arrival,
sends along all its out-edges, and marks itself visited. Later arrivals
are dropped. The graph is code: one branch per node in `relax()`.

**Robustness.** Messages carry their distance, so the answer doesn't
come from measuring time. Ping only decides which path arrives first,
and that's correct as long as jitter < `UNIT`.

**The answer.** Nodes become visited in order of increasing distance, so
the distance on the message that completes the visited set is the
maximum shortest-path distance.

**Unreachable nodes.** A watchdog message sleeps on the slowest server
(999 ms). If it wakes up while nodes are still unvisited, the answer is
`-1`. You can't otherwise observe that something never happens, so a
timeout is the only way to detect it. This is race logic's *inhibit*
operation.

### `ping/0064_minimum_path_sum.echo`

The grid version of 743, and the classic race-logic example. Each cell
is a node, and entering a cell costs its value as a delay. A signal
floods right and down from the top-left. The first arrival at the
bottom-right took the cheapest path. Cells fire only once, so the flood
costs O(cells) requests rather than O(paths).

### `ping/1094_car_pooling.echo`

**Idea.** Discrete-event simulation where the network is the event queue.
Every pickup and dropoff is sent through a ping proportional to its
location, so events arrive in the order the car meets them. The register
is just the car's current load and an event count.

**Ties.** At the same location, passengers get off before new ones get
on. Dropoffs sleep `2x` units and pickups `2x + 1`, so the dropoff wins
by one unit. With capacity 4 the answer is `false`; with 5 it's `true`.

### `ping/0933_number_of_recent_calls.echo`

**Idea.** A sliding window with no stored timestamps. Each call increments
the counter, prints it, and schedules its own *expiry*: a message that
decrements the counter `W` later. The window lives on the network.

**Ties.** The window `[t - W, t]` is inclusive, so an expiry landing on
the same instant as a new call must arrive after it. Times are doubled
and expiries sleep `2W + 1`. This tolerates less than 0.5 ms of jitter.

---

## More ping algorithms

Race logic matches what the programs above do.<sup>[1](#refs)</sup>
Values are encoded as arrival times, and four operations replace
Boolean gates:

| race logic       | here                                            | gives |
| ---------------- | ----------------------------------------------- | ----- |
| delay by `k`     | send via `9000 + k`                             | `+ k` |
| first arrival    | act on the first message, drop the rest         | `min` |
| last arrival     | count arrivals, act on the last                 | `max` |
| inhibit          | a watchdog cancels anything after it            | timeout / "never" |

Anything shaped like "min/max over sums of delays" maps directly, which
covers shortest paths, the critical path, alignment DP, and event
scheduling. Below are ideas worth building, roughly in order of payoff.

### Edit distance (LeetCode 72) and LCS (1143)

The original race-logic application was DNA alignment
(Needleman-Wunsch).<sup>[1](#refs)</sup> It's exactly 0064 on a different
grid: cell `(i, j)` has edges

- `(i+1, j)` and `(i, j+1)` with delay 1 (delete or insert);
- `(i+1, j+1)` with delay 0 if `a[i] == b[j]`, else 1.

The first arrival at `(m, n)` is the edit distance. Strings up to about
6x6 fit a 49-bit visited mask. For LCS, keep only the insert/delete edges
and free diagonals, then `LCS = (m + n - dist) / 2`. A code generator
that emits the `flood()` branch table would make this practical.

### Parallel Courses III (LeetCode 2050): last arrival = max

Each course fires when its *last* prerequisite arrives, then sleeps
`time[i]` and signals its dependants. The answer is the time of the last
finish. This needs a small arrival counter per node (2 bits each for
in-degree ≤ 3 covers ~20 nodes) instead of a visited bit. It's the AND
gate to 743's OR gate. Detecting a cycle needs a watchdog: if it fires
before every course has finished, there's a cycle.

### Drum memory: tag-free arrays

Push N cells through a FIFO loop of latency `P` (the same server every
time), `SPACE` ms apart, and the arrival phase becomes the address. Slot
`i` is "the i-th arrival after the marker", with no tags and no
searching. A cell is written by re-sending a different value when its
slot comes by.

Bubble sort on a drum is a single rotation per pass:

```
// on arrival of slot j (the j-th since the marker), holding `held`:
send(PING .. 9000 + P - SPACE .. ECHO .. min(held, cur))  // lands in slot j - 1
held = max(held, cur)
// at slot END: send(PING .. 9000 + P .. ECHO .. held)      // stays in slot END
```

The ping farm keeps the drum aligned. Sending with `P - SPACE` instead
of `P` moves a value back one slot. That's O(N²) requests, against
O(N³) for the tagged version.

### Rule 110 / Game of Life on a drum

Same drum, one rotation per generation. A cell's neighbours arrive
consecutively, so keep the last two cells in the register (two bits) and
emit the new value of the middle cell with latency `P - SPACE`, which
keeps it aligned. That's a 1-D cellular automaton in a one-register
machine. Rule 110 is Turing complete, so with a drum that can grow this
is an argument the language is too.

### Sliding-window problems via expiry messages

0933's trick generalises. Any value entering a window schedules its own
removal:

- **Hit counter (LeetCode 362)** and **logger rate limiter (359)**: the
  limiter keeps a "recently seen" bit per key that an expiry clears.
- **Max average subarray (643)**: push value `x` at time `i`, schedule
  `-x` at `i + k`, and keep a running sum and its best.
- **Sliding window maximum (239)** is harder. Max isn't invertible, so
  expiry alone isn't enough. A good open problem.

### Event simulations

Same shape as 1094: the network is the event queue.

- **Meeting Rooms II (253)**: track the maximum load instead of
  comparing it against a capacity.
- **Number of Students Doing Homework (1450)**: count the starts before
  the query time minus the ends before it. One query event per run.
- **Single-Threaded CPU (1834)**: a task becomes available by sleeping
  until its enqueue time. Picking the shortest available task is a race
  among the waiting tasks.
- **Elevator, traffic light or bank queue** simulations as open-ended
  demos.

### Propagation on trees and grids

- **Time Needed to Inform All Employees (1376)**: broadcast down a tree.
  Each manager forwards with `informTime[m]` delay, and the answer is the
  last arrival.
- **Rotting Oranges (994)**: BFS with unit delays on a small grid. Store
  the fresh-orange mask in the register. The answer is the minute the
  mask hits 0, or `-1` from a watchdog.
- **Second Minimum Time (2045)**: traffic lights become pings that depend
  on the arrival phase. It needs a clock (see below), so it's a real
  challenge.

### Barriers and clocks

- **Ping barrier.** Instead of counting messages per pass (the sieve's
  `LEFT`/epoch machinery), send a marker to a server slower than the
  whole pass. When the marker arrives, the pass is over. That turns the
  asynchronous bag into lockstep rounds.
- **Metronome.** A message bouncing on a 1 ms server, incrementing as it
  goes, puts "now" in the register (packed with everything else). With
  a real clock the radix sort's jitter no longer accumulates, because
  compensation can use measured arrival times instead of ideal ones.
- **Sleep sort in O(log V) requests.** With servers at latencies
  `1, 2, 4, ...` a value sleeps its total delay one binary digit per hop.
  Use the 0 ms server for zero bits, so every element makes the same
  number of hops and per-hop overhead cancels out.

### Other ideas

- **Josephus (1823) on a drum**: eliminate every k-th arrival, and the
  circle is the ring itself.
- **Floyd's cycle detection (141, 287)** with the tortoise and the hare
  as two messages walking the list at pings 2 and 1.
- **Distributed algorithms** if a forwarding server lets programs message
  each other: leader election by randomized timeout (as in Raft), or
  token rings.

<a name="refs"></a>
**References**

1. Madhavan, Sherwood, Strukov, *Race Logic: A hardware acceleration for
   dynamic programming algorithms*, ISCA 2014. Follow-ups:
   [IEEE Micro 2016](https://sites.cs.ucsb.edu/~sherwood/pubs/IEEEMicro-16-race.pdf),
   [DAC 2016](https://engineering.ucsb.edu/~sherwood/pubs/DAC-16-race.pdf),
   and a silicon DNA aligner at
   [CICC 2017](https://sites.cs.ucsb.edu/~sherwood/pubs/CICC-17-racelogic.pdf).
2. Madhavan, Daniels, Stiles, *Temporal State Machines: Using temporal
   memory to stitch time-based graph computations*
   ([arXiv:2009.14243](https://arxiv.org/pdf/2009.14243)). Temporal
   memory plus race logic, which is close to "drum memory + race" above.

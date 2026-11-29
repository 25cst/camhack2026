# Multi-node problems

LeetCode-style problems where every file is a node. Each folder uses the
`web/problems/` layout from `sirius/vibecode-leetcode-ui`, plus a
`solution/` folder with one file per node:

```
<slug>/
  description.md   frontmatter + statement
  editorial.md     how the solution works
  tests.json       test cases
  starter/         one empty file per node
  solution/        one file per node
```

The code uses the syntax on `marcell-parser` (`else if`, `& ^ |`, `0x`
and `0b` literals), plus `print`. Note that `& ^ |` bind more loosely
than `+ -`, so `reg & 0xFF - 1` is `reg & 0xFE`. Every field read is
parenthesised for that reason.

In every problem in the first two tables, each node has its own input
and prints its own answer, and the answer depends on talking to the
others. The nodes are the parties in the problem (players, employees,
courses, gardens), not storage for a program that would make sense on
one node.

**Multi-party problems:**

| problem            | difficulty | nodes | the parties, and what they work out together            | sends  |
| ------------------ | ---------- | ----: | ------------------------------------------------------- | -----: |
| `guess-number`     | Easy       |     2 | guesser and picker: binary search over a secret (LC 374) |  2..54 |
| `inform-employees` | Medium     |     8 | employees: news down an org chart only known from below (LC 1376) |  0..14 |
| `flower-planting`  | Medium     |     8 | gardens: greedy colouring, waiting on lower labels (LC 1042) |  0..10 |
| `parallel-courses` | Medium     |     8 | courses: dataflow over prerequisites (LC 2050)          |  0..20 |
| `stable-matching`  | Hard       |     8 | proposers and receivers: Gale–Shapley, then termination detection |  3..36 |

**Earlier problems that also fit:**

| problem           | difficulty | nodes | what it's about                              | sends    |
| ----------------- | ---------- | ----: | -------------------------------------------- | -------: |
| `handshake`       | Easy       |     2 | two nodes swap inputs                        |        2 |
| `find-the-winner` | Medium     |     9 | friends pass a token round a ring (LC 1823)  |  1..143  |
| `leader-election` | Medium     |     5 | Chang–Roberts on a ring                      |  14..20  |
| `prison-cells`    | Hard       |     8 | cells in lockstep, a synchronizer (LC 957)   |  0..196  |
| `count-nodes`     | Hard       |     8 | the echo algorithm, termination detection    |  4..112  |

**Earlier problems that don't fit.** These use nodes as a data
structure: buckets, a pipeline, a sorting line. The problem itself has
one input and one answer.

| problem           | difficulty | nodes | what it's about                              | sends    |
| ----------------- | ---------- | ----: | -------------------------------------------- | -------: |
| `sort-colors`     | Easy       |     4 | buckets, with file order as the output       |   1..10  |
| `add-two-numbers` | Easy       |     5 | a ripple-carry chain                         |    1..4  |
| `prime-sieve`     | Medium     |    11 | a pipeline, flow control with acks           |  2..109  |
| `sort-an-array`   | Medium     |     9 | systolic sort, counts instead of end markers |   2..44  |

`IDEAS.md` is the earlier, rougher brainstorm these came from.

## What the problems assume

None of this is in the runner yet. The engine runs nodes one after
another, and `node://` goes to the fake network. These problems need:

- **Nodes run concurrently.** A test case ends when every queue is empty
  and nothing is in flight.
- **`send "node://NAME/?n=X"`** puts `X` on the queue of `NAME.echo`
  after a random delay. Messages can arrive in any order. **The sender
  gets no reply.** A sender that needs to identify itself does so in the
  message's high bits (`prison-cells` does this).
- **Per-node inputs.** Each `tests.json` param is named after a node
  (its file name without `.echo`), and that list is put on that node's
  queue before its `on_start` runs. A node with no param, or `[]`,
  starts with an empty queue. Its own input is always first in its
  queue, ahead of anything other nodes send. A node can't tell when its
  input has ended, so variable-length inputs end in `0` (labels start
  at 1).
- **Output** is each node's printed lines, in file-name order. Most of
  these problems rely on that: `c0` printing before `c1` is what sorts
  the output in `sort-colors` and `sort-an-array`.

### `links` in tests.json

`links` is an addition to the existing `tests.json` format. It's
optional and lists the nodes each node may send to:

```json
"links": { "n0": ["n1"], "n1": ["n2"], "n2": ["n0"] }
```

The runner should fail a `node://` send that isn't on the list, so a
ring can't be cheated with a direct send. It can be top-level, or set
per case when the topology changes (`count-nodes`, where the links are
the graph's edges).

## How the solutions were checked

Every solution was run 300 times per test case against a throwaway
simulator of the semantics above. The simulator varied latencies and
scheduling each run, so delivery order differed from run to run. All
runs passed.

Plausible naive solutions fail the same tests. A sieve without acks
prints composites and scrambles the order, and prison cells with one
slot per neighbour hangs. The simulator isn't in the repo, so this has
to be checked again in the real runner once `print` and `node://`
exist.

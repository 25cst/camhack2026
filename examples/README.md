# Example programs

Example programs in the syntax accepted by the parser on `marcell-parser`
(`runtime/src/parser/`), following the semantics of
`runtime/src/executor/instance.rs`. The executor spawns one tokio task
per request and doesn't guarantee reply order, so every program outside
`ping/` is written to be correct under any delivery order.

Every program here parses with that parser and has been run end to end
against mock servers, giving the expected output.

`EXPLANATIONS.md` walks through every program, and ends with a survey of
further ping-based algorithms.

`multi-node/` holds LeetCode-style problems where every file is a node,
with tests and solutions. See `multi-node/README.md`.

The programs assume two servers. Both ignore extra query parameters:

| endpoint              | effect                     | reply      |
| --------------------- | -------------------------- | ---------- |
| `/echo?n=X`           | none                       | `X`        |
| `/print?s=TEXT&n=X`   | prints `TEXT`              | `X` (or 0) |

The `ping/` programs also assume a ping farm: `localhost:9000+t` replies
after `t` ms (t = 0..999), so replies arrive in order of send time plus
latency, give or take some jitter.

Any echo server's access log works as `print` too. Without some server
with a visible side effect, a program's output can't be observed.

| program                                   | technique                                | requests |
| ----------------------------------------- | ---------------------------------------- | -------: |
| `fizzbuzz.echo`                           | the message is the loop counter          |      101 |
| `bubble_sort.echo`                        | tagged cells, packed-struct register     |     ~284 |
| `leetcode/0009_palindrome_number.echo`    | register-only tail-call loop             |        1 |
| `leetcode/0020_valid_parentheses.echo`    | stack as decimal digits in the register  |      ~54 |
| `leetcode/0070_climbing_stairs.echo`      | register-only tail-call loop             |        1 |
| `leetcode/0121_best_time_to_buy...echo`   | in-order scan over tagged cells          |      ~34 |
| `leetcode/0136_single_number.echo`        | order-independent fold, XOR by hand      |        6 |
| `leetcode/0169_majority_element.echo`     | order-independent fold, merged message   |        8 |
| `invented/prime_sieve.echo`               | the wire is a set, epoch bit per pass    |    ~1600 |
| `invented/collatz_threads.echo`           | every message is a thread                |    ~3200 |
| `ping/radix_sleep_sort.echo`              | sleep sort per digit + time compaction   |       56 |
| `ping/0064_minimum_path_sum.echo`         | race logic: first arrival = min          |       13 |
| `ping/0215_kth_largest.echo`              | reversed sleep sort, k-th arrival        |        7 |
| `ping/0743_network_delay_time.echo`       | network as Dijkstra's priority queue     |        9 |
| `ping/0933_number_of_recent_calls.echo`   | window via self-scheduled expiries       |       12 |
| `ping/1094_car_pooling.echo`              | network as a discrete-event queue        |        5 |

Request counts with `~` depend on delivery order.

## Syntax

```
# line comment
proc_name {              # procedure; on_start / on_message are special
    reg = expr
    send string_expr     # no parentheses
    invoke proc_name
    if expr { ... }
    if expr { ... } else { ... }
}
```

- A number expression is built from integer literals, `reg`, `recv` (no
  parentheses), `( )`, unary `+ -`, `* /` and binary `+ -`. That's all:
  no comparisons, no `& | ^ %`.
- A string expression is parts joined by `..`, where each part is a
  `"string"` or a number expression. `..` binds loosest, so
  `"n=" .. reg + 1` is `"n=" .. (reg + 1)`. A part can't be a
  parenthesised concat.
- `if` is true for any nonzero value. `else` must be followed by `{`,
  so `else if` is written `else { if ... }`.
- Newlines are insignificant. Statements need no separators, and
  expressions can continue across lines.

Since there's no `const`, programs pack register fields in **decimal**
so the constants read at a glance: digits `a..b` of reg are
`reg / 10^a - reg / 10^(b+1) * 10^(b-a+1)`, e.g. `reg / 1000 -
reg / 100000 * 100` is digits 3..4. Each program's header lists its
fields.

## Tricks

1. **The message is the loop counter.** `on_message { reg = recv ...
   send ECHO .. reg + 1 }` loops through the network with no loop
   construct.
2. **The reply can carry the next step.** `print` echoes `n`, so a single
   request prints a line and schedules the next iteration. Because the
   next print waits for the previous reply, output stays in order.
3. **A tail call is a loop.** `invoke` pushes the body onto the
   executor's own stack, so a self-call as the last statement uses
   constant space. You get register-only loops without touching the
   network (`0070`, `0009`).
4. **The register is a packed struct.** Read a field with
   `reg / 10^a - reg / 10^b * 10^(b-a)`. Write one by adding the
   difference (`reg = reg + (new - old) * 10^a`) or rebuilding the word.
5. **Merge the message into the state.** `reg = recv * 10^k + reg`.
   `recv` consumes the value and there's only one register, so this is
   the only way to look at the state and the message in the same
   expression. Afterwards `reg - reg / 10^k * 10^k` restores the state.
6. **Delay-line memory.** For ordered data, store tagged cells
   (`index * 1000 + value`). To read one, receive messages and re-send
   any that aren't the one you want.
7. **Skip tags when order doesn't matter.** XOR, sums, min/max,
   Boyer-Moore and sieving all treat the wire as a multiset. These
   programs are much shorter.
8. **Multi-pass over a bag needs an epoch bit.** Counting "process N
   messages per pass" is wrong under reordering. A survivor re-sent
   mid-pass can return in the same pass and displace an item that hasn't
   been checked. The naive sieve only works if replies arrive in the
   order they were sent, and prints composites otherwise.
9. **Comparisons by division.** For `|a - b| < K`, `a > b` is
   `(a - b + K - 1) / K`, which is 0 or 1. Use it as an `if` condition,
   or as a branchless select: `min = a + (b - a) * (a > b)`.
10. **Idioms for the other missing operators.** `if a - b` means `!=`
    (swap the branches for `==`), `x - x / m * m` means `x % m`, `p * q`
    means `p && q`, `p + q` means `p || q` inside an `if`. Bit `k` of `x`
    is `x / 2^k - x / 2^(k+1) * 2`.
11. **Branch tables without `else if`.** A run of independent
    `if X - k { } else { ... }` statements, of which exactly one fires
    (`0064`, `0743`).
12. **Decide where the print reply goes.** Every send produces a message
    that something has to consume. You can:
    - aim it at your future self: in `0121` the reply is a fake cell for
      day N, the day the program is waiting for anyway;
    - make it something the next phase discards: in the sieve it's a 0,
      a multiple of every prime;
    - set a DEAD flag that swallows everything (`0020`).
13. **Halt by letting the wire go quiet.** The program ends when nothing
    is in flight.
14. **Messages are green threads** (`collatz_threads`). `on_message` acts
    as the scheduler and the register is shared memory.

## Gotchas found while writing these

- **No `return`, so sentinels must guard everything.** FizzBuzz first
  used 0 to mean halt, and `0 mod 15 == 0` made it print FizzBuzz forever.
- **Reordering is real.** If two `print`s are in flight at once, lines can
  come out swapped. Bubble sort waits for each print's ack before looking
  for the next cell.
- **Fields overflow silently into their neighbours.** Negative values
  break packing entirely. The Valid Parentheses stack is 9 deep at most.
- **An i64 is 18 decimal digits.** Message plus state has to fit, which is
  why Collatz runs to N = 100 rather than 300.
- **Lookups spin.** Waiting for one cell re-sends every other cell
  repeatedly, so cost grows as O(n) requests per lookup.
- **Hops add overhead.** A message that takes two hops loses ~1 ms per hop
  to a message that takes one. The old 0933 had 1 ms margins and failed
  most runs; keep timing margins well above that.

## Executor behaviour worth knowing / maybe fixing

- **Without `on_message`, the program exits before its last requests
  land.** `on_message` returns immediately when the procedure is
  missing, so `execute()` doesn't wait for anything in flight. `0009`
  and `0070` print nothing, and the orphaned request task then panics on
  its "should not happen" `expect` because the receiver is gone. It
  should drain in-flight messages either way. (The test harness patched
  this.)
- **`recv` with nothing in flight hangs forever.** It doesn't error.
  `ProgramState` holds its own `msg_send`, so the channel never closes and
  `ExecutorError::MpscChannelClosed` can't happen.
- **`on_message` loops forever if it doesn't `recv`.** The queue stays
  non-empty, so the executor keeps calling it.
- **Any non-integer reply or HTTP error kills the whole program.** There
  is no fire-and-forget send.

## Missing from the parser, by how much it'd help

1. **Comparisons `== != < > <= >=`.** The lexer already produces these
   tokens and `NumberExpr` already has `Eq`/`Lt`/`Gt`/`Leq`/`Geq`, but
   the expression parser never consumes them. `if reg == 1 {` is
   currently a parse error. `Neq` has a token but no AST node.
2. **`& | ^`.** In `NumberExpr` (`BitwiseAnd`/`Or`/`Xor`) but not even
   lexed: `&` is an `InvalidToken`. Their absence is why fields are
   decimal and why `0136` is fifteen lines instead of two.
3. **`const`.** Pure compile-time sugar, and the biggest readability win.
   Every field read is spelled out in full, so constants like
   `reg / 1000000000 - reg / 1000000000000 * 1000` repeat dozens of times.
4. **`else if`.** Sugar for `else { if ... }`. Its absence makes
   branch tables deep or forces the run-of-ifs idiom.
5. **`%`**, and `&&`/`||` with lower precedence than comparisons.
6. **Hex or `2^k` literals**, if bit fields are to come back.
7. **`while`.** Sugar for a tail-recursive procedure.
8. **`pending`, the number of messages in flight.** It would replace
   most hand-maintained LEFT/LIVE counters.
9. **`halt` / `return`.**
10. **A send whose reply is discarded, or a rule that non-numeric replies
    are dropped.** Today every request costs a message you must handle.

Parser rough edges, rather than missing features:

- A procedure defined twice silently keeps the last one (`HashMap`
  collect), and `invoke` of an undefined procedure is only caught at
  runtime.
- The parser's `ErrorCat` enums don't derive `Debug`, so a parse error
  can't be printed with `{:?}`.

## More problem ideas

- **Bag sort.** Sort with no index tags: one pass per output element,
  emit the minimum, drop one copy of it next pass, and handle duplicates.
- **50!** It doesn't fit in an i64, so the digits have to live on the
  wire as tagged cells, with a sequential carry walk.
- **Josephus** (LeetCode 1823). The circle is literally the ring of
  messages. It's trivial with FIFO delivery and a real puzzle without it.
- **Merge two sorted lists** (LeetCode 21). Two tagged streams, with both
  cursors packed into the register.
- **Two Sum** (LeetCode 1). Needs random access, so it becomes an O(n²)
  dance of probe messages.
- **Game of Life on a small torus.** Every cell has to meet its 8
  neighbours somehow.
- **Tower of Hanoi.** Move `i` goes from `(i & (i - 1)) % 3` to
  `((i | (i - 1)) + 1) % 3`, so it's a register-only bit trick once `&`
  and `|` exist.
- **Scoring by requests.** A competition variant where the score is the
  number of HTTP requests, i.e. network traffic.

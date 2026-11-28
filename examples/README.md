# Example programs

Example programs in a proposed readable syntax, following the semantics
of `runtime/src/executor/instance.rs`. The executor spawns one tokio task
per request and doesn't guarantee reply order, so every program outside
`ping/` is written to be correct under any delivery order.

`EXPLANATIONS.md` walks through every program, and ends with a survey of
further ping-based algorithms.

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
| `bubble_sort.echo`                        | tagged cells, packed-struct register     |      284 |
| `leetcode/0009_palindrome_number.echo`    | register-only tail-call loop             |        1 |
| `leetcode/0020_valid_parentheses.echo`    | stack as base-4 digits in the register   |      ~54 |
| `leetcode/0070_climbing_stairs.echo`      | register-only tail-call loop             |        1 |
| `leetcode/0121_best_time_to_buy...echo`   | in-order scan over tagged cells          |      ~34 |
| `leetcode/0136_single_number.echo`        | order-independent fold, no tags          |        6 |
| `leetcode/0169_majority_element.echo`     | order-independent fold, merged message   |        8 |
| `invented/prime_sieve.echo`               | the wire is a set, epoch bit per pass    |    ~1600 |
| `invented/collatz_threads.echo`           | every message is a thread                |   ~14000 |
| `ping/radix_sleep_sort.echo`              | sleep sort per digit + time compaction   |       56 |
| `ping/0064_minimum_path_sum.echo`         | race logic: first arrival = min          |       13 |
| `ping/0215_kth_largest.echo`              | reversed sleep sort, k-th arrival        |        7 |
| `ping/0743_network_delay_time.echo`       | network as Dijkstra's priority queue     |        9 |
| `ping/0933_number_of_recent_calls.echo`   | window via self-scheduled expiries       |       12 |
| `ping/1094_car_pooling.echo`              | network as a discrete-event queue        |        5 |

Request counts with `~` depend on delivery order.

## Syntax used

```
const NAME = expr        // textual macro, substituted wrapped in parens
proc_name:               // procedure; on_start / on_message are special
    reg = expr
    send(string_expr)
    other_proc()         // Invoke
    if expr { ... } else if expr { ... } else { ... }
```

Precedence follows Rust, loosest first: `..`, then comparisons, then
`|`, `^`, `&`, `+ -`, `* /`. Statements don't need separators, and
expressions can continue across lines.

`const` and `else if` are pure sugar and compile to the existing AST.
Everything else maps 1:1 onto `definitions.rs`.

## Tricks

1. **The message is the loop counter.** `on_message: reg = recv(); ...;
   send(echo .. reg + 1)` loops through the network with no loop
   construct.
2. **The reply can carry the next step.** `print` echoes `n`, so a single
   request prints a line and schedules the next iteration. Because the
   next print waits for the previous reply, output stays in order.
3. **A tail call is a loop.** `Invoke` pushes the body onto the
   executor's own stack, so a self-call as the last statement uses
   constant space. You get register-only loops without touching the
   network (`0070`, `0009`).
4. **The register is a packed struct.** Read a field with
   `reg / 2^k & mask`. Write one by rebuilding the whole word. `const`
   field views make this readable.
5. **Merge the message into the state.** `reg = recv() * MSG + reg`.
   `recv()` consumes the value and there's only one register, so this is
   the only way to look at the state and the message in the same
   expression. Afterwards `reg & STATE` restores the state.
6. **Delay-line memory.** For ordered data, store tagged cells
   (`index * CELL + value`). To read one, receive messages and re-send any
   that aren't the one you want.
7. **Skip tags when order doesn't matter.** XOR, sums, min/max,
   Boyer-Moore and sieving all treat the wire as a multiset. These
   programs are much shorter.
8. **Multi-pass over a bag needs an epoch bit.** Counting "process N
   messages per pass" is wrong under reordering. A survivor re-sent
   mid-pass can return in the same pass and displace an item that hasn't
   been checked. The naive sieve only works if replies arrive in the
   order they were sent, and prints composites otherwise.
9. **Branchless selects.** Comparisons return 0 or 1:
   `min = a + (b - a) * (b < a)`.
10. **Idioms for missing operators.** `if a - b` means `!=`,
    `x - x / m * m` means `x % m`, `(p) & (q)` means `&&`.
11. **Decide where the print reply goes.** Every send produces a message
    that something has to consume. You can:
    - aim it at your future self: in `0121` the reply is a fake cell for
      day N, the day the program is waiting for anyway;
    - make it something the next phase discards: in the sieve it's a 0,
      a multiple of every prime;
    - set a DEAD flag that swallows everything (`0020`).
12. **Halt by letting the wire go quiet.** The program ends when nothing
    is in flight.
13. **Messages are green threads** (`collatz_threads`). `on_message` acts
    as the scheduler and the register is shared memory.

## Gotchas found while writing these

- **No `return`, so sentinels must guard everything.** FizzBuzz first
  used 0 to mean halt, and `0 mod 15 == 0` made it print FizzBuzz forever.
- **Reordering is real.** If two `print`s are in flight at once, lines can
  come out swapped. Bubble sort waits for each print's ack before looking
  for the next cell.
- **`&` binds tighter than `==`.** Write `(a == b) & (c == d)` with the
  parentheses.
- **Fields overflow silently into their neighbours.** Negative values
  break packing entirely. The Valid Parentheses stack is 16 deep at most.
- **Lookups spin.** Waiting for one cell re-sends every other cell
  repeatedly, so cost grows as O(n) requests per lookup.

## Executor behaviour worth knowing / maybe fixing

- **`recv()` with nothing in flight hangs forever.** It doesn't error.
  `ProgramState` holds its own `msg_send`, so the channel never closes and
  `ExecutorError::MpscChannelClosed` can't happen.
- **`on_message` loops forever if it doesn't `recv()`.** The queue stays
  non-empty, so the executor keeps calling it.
- **Any non-integer reply or HTTP error kills the whole program.** There
  is no fire-and-forget send.

## Missing instructions, by how much they'd help

1. **`const` / named bit fields.** Pure compile-time sugar, and the biggest
   readability win. Something like `field HELD = reg[0..16]` would remove
   most of the magic numbers.
2. **`%`, `!=`, `<<`, `>>`, unary `-` and `!`, and `&&`/`||` with lower
   precedence than comparisons.**
3. **`while`.** Sugar for a tail-recursive procedure.
4. **`pending()`, the number of messages in flight.** It would replace
   most hand-maintained LEFT/LIVE counters.
5. **`halt` / `return`.**
6. **A send whose reply is discarded, or a rule that non-numeric replies
   are dropped.** Today every request costs a message you must handle.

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
  `((i | (i - 1)) + 1) % 3`, so it's a register-only bit trick.
- **Scoring by requests.** A competition variant where the score is the
  number of HTTP requests, i.e. network traffic.

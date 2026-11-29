---
title: 4-bit counter
summary: A clock ticks four D flip-flops, and logic gates add 1 on every tick.
order: 1
files: clock, dff0, dff1, dff2, dff3, not0, xor1, xor2, xor3, and1, and2, display
---

A synchronous 4-bit counter built from logic gates, one node per part. It
counts up by one on every clock tick: `0000`, `0001`, `0010`, … `1111`, then
wraps to `0000`, and keeps going until you press **Stop**.

- **`clock.echo`** is the clock: a node that sends a tick to every flip-flop
  every 500 ms. It times itself with the echo server, which replies after a
  delay.
- **`dff0`–`dff3`** are D flip-flops holding the four bits. On a tick, each
  one takes the value at its D input and sends it on.
- **`not0`, `xor1`–`xor3`, `and1`, `and2`** work out the next count. Bit *i*
  flips when every bit below it is 1, so `D0 = NOT Q0`, `D1 = Q1 XOR Q0`, and
  the AND gates carry "everything below is 1" up the chain.
- **`display.echo`** collects the bits and prints the count halfway through
  each tick, after the gates have settled.

Gates talk with `send "node://<gate>/<pin><bit>"`: `node://xor1/21` sets
input 2 of `xor1` to 1. Every part also lights up its wire in the
**Diagram** tab. Change `PERIOD` in `clock.echo` to speed it up or slow it
down.

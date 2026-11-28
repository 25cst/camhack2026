## Execution Model

Each program state consists of
- A message queue of unlimited size
- One register to store values (proposed to remove this)
- Any number of procedures

There are two special procedures: `on_start` and `on_message`, both optional.
- The first time `execute()` is called, `on_start` runs if exists.
- Every time a message is received, it is put to the message queue. Whenever the
  queue is non-empty, `on_message` runs

Behaviour of `RECV`
- If message queue is empty, blocks. Wait for a message.
- If multiple `RECV` appears in the same expression, they will be evaluated in
  the order they appear.

# Playground projects

Every folder here is a demo project in the Playground's project list
(`playground/counter/` → `/playground/counter`). It's laid out like a problem
(see `problems/README.md`), without the tests:

```
playground/<slug>/
  description.md   required: frontmatter + markdown shown before the first run
  starter/         the project's files, one editor tab (and node) each
  diagram.ts       optional: draws the files as a diagram, like a problem's
```

```markdown
---
title: 4-bit counter
summary: One line for the project list.
order: 1                       # position in the list
files: clock, dff0, dff1       # tab order (no extension); the rest follow alphabetically
---
```

A playground run has a single case with the one input from the Output tab,
put on the queue of the node picked there (the first file by default), and
no time limit: it goes on until every node is idle, or Stop.

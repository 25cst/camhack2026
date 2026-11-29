# Problems

Every folder here is one problem. The folder name is the URL slug
(`problems/echo/` → `/problems/echo`). Edit the files and the dev server
hot-reloads.

```
problems/<slug>/
  description.md   required: frontmatter + problem statement
  editorial.md     optional: shown in the "Editorial" tab
  tests.json       optional: sample test cases shown in the "Testcase" tab
  starter.txt      optional: initial code in the editor
```

## description.md

Plain markdown (GitHub-flavoured: tables, strikethrough, etc.) with a small
frontmatter block. Only flat `key: value` lines are supported.

```markdown
---
id: 1
title: Echo
difficulty: Easy          # Easy | Medium | Hard
tags: Messages, Basics    # comma separated
timeLimit: 2000           # per test case, in ms (optional, default 2000)
---

Statement goes here...
```

Follow the LeetCode conventions so it renders the same way:

- `**Example 1:**` then a fenced code block with `Input:` / `Output:` lines
  (the block is rendered with a grey left border).
- `**Constraints:**` then a bullet list.
- Inline code with backticks.

## tests.json

```json
{
  "params": ["messages"],
  "cases": [
    { "inputs": { "messages": "[1,2,3]" }, "expected": "[1,2,3]" }
  ]
}
```

`params` are the labelled input boxes in the Testcase tab (`messages =`).
Values are passed to the runtime as strings, and the program's output is
compared to `expected` after trimming whitespace.

> The three problems in this folder are placeholder content written before the
> language syntax was designed; rewrite them once it is.

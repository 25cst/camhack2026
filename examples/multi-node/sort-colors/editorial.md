## Approach: Let file order do the sorting

### Intuition

The judge already puts `c0`'s lines before `c1`'s and `c1`'s before
`c2`'s. So if every `0` is printed by `c0`, every `1` by `c1` and every
`2` by `c2`, the output is sorted, whatever order things happen in.

`in` just sends each color to the node named after it. The address is
built from the number itself: `"node://c" .. reg`. A bucket prints
everything it receives. All its messages are the same color, so the
order they arrive in doesn't matter.

This is counting sort, with the nodes as the buckets.

### Implementation

`in.echo`:

```
on_message {
    reg = recv
    send "node://c" .. reg .. "/?n=" .. reg
}
```

`c0.echo`, `c1.echo` and `c2.echo`:

```
on_message {
    print recv
}
```

### Complexity Analysis

- Messages: `n`, one per color.
- Space: nothing is stored. The register is only scratch.

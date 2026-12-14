[![make.fun](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/Richat1801/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636-entry/rank.svg)](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/Richat1801/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636-entry/reward.svg)](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

# Fastest Top-10 Word Frequency Sprint in Node

Entry for the make.fun bounty
[u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636):
read the only `.in` file in the input directory, find the ten most
frequent lowercase words, and write `<word> <count>` lines (count
descending, ties in ascending byte order) to the matching `.out` file.
Least CPU time wins.

## Approach

`main.ts` (plain JavaScript, Node 22 standard library only) is built to
avoid per-occurrence allocation:

- The input is read once as bytes and scanned in a single pass; a word
  is a maximal run of `a-z` bytes, everything else is a separator, and a
  word ending exactly at EOF is counted.
- Occurrences are counted in a custom open-addressing hash table over
  the raw bytes — one interleaved `Int32Array` of
  `(offset+1, length, count, hash)` slots, presized from the file size
  with a grow-and-rehash path past 70% load. No string is created for a
  word until the final output.
- The 32-bit hash is only a filter: a slot matches only when hash,
  length, and every byte match, so hash-collision word pairs stay
  separate and long words sharing a long prefix are compared in full.
  Int32 counts stay exact past 65,535, and there is no plain-object
  counter to miscount `constructor`.
- Selection walks only the distinct-word slots and keeps the best ten
  in a small sorted array, comparing candidates byte-by-byte against
  the current 10th place — exact tie handling at the cut, no full sort
  of every distinct word.

Benchmarked locally against `String.match` + `Map` counting (the
reference-style approach) on the kit practice input plus synthetic
prose-like, distinct-heavy, few-distinct, long-word, and all-tied
inputs: roughly 3x less CPU in total.

## Run

```sh
MAKEFUN_INPUT_DIR=/path/to/input MAKEFUN_OUTPUT_DIR=/path/to/output node main.ts
```

Both variables fall back to `/input` and `/output`.

## License

MIT — see [LICENSE](LICENSE).

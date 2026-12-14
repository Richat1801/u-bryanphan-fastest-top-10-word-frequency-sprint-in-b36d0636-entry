// Fastest Top-10 Word Frequency Sprint — make.fun entry.
//
// Strategy (least CPU wins, so this avoids allocating a string per word
// occurrence):
//   * Read the whole input file once as bytes.
//   * Scan it in a single pass. A word is a maximal run of bytes a-z;
//     every other byte (space/tab/LF/CR runs, at either end or between
//     words) is a separator. A word at EOF with no trailing whitespace
//     is counted because the scan ends exactly at the buffer end.
//   * Count occurrences in a custom open-addressing hash table over the
//     raw bytes. Each slot stores (offset+1, length, count, hash) in one
//     interleaved Int32Array; offset+1 lets 0 mean "empty slot", so the
//     zero-filled array needs no initialisation pass. No string is built
//     for a word until the final top-10 output.
//   * The 32-bit hash (multiplier 31) is only a filter: two different
//     words can share it, so a slot matches only when hash AND length
//     match AND every byte of the stored word equals the new word's
//     bytes. Hash-collision pairs therefore stay separate, and words of
//     any length (tested to 3,000 letters sharing a 2,999-letter prefix)
//     are compared in full. Counts live in Int32 slots, so counts past
//     65,535 are exact. There is no plain-object counter, so the word
//     "constructor" counts like any other.
//   * The table is presized from the file size and grows (rehashing from
//     the recorded slot list) if distinct words ever pass 70% load, so
//     probing always terminates.
//   * Selection walks only the recorded distinct-word slots and keeps
//     the best ten in a tiny sorted array: count descending, then word
//     ascending in byte order (a word that begins another comes first).
//     Candidates are compared byte-by-byte against the current 10th
//     place, so ties at the 10th count keep exactly the words that come
//     first in byte order, and no full sort of every distinct word runs.

import fs from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const name = fs.readdirSync(inDir).find((f) => f.endsWith('.in'));
const buf = fs.readFileSync(inDir + '/' + name);
const u = new Uint8Array(buf.buffer, buf.byteOffset, buf.length);
const n = u.length;

// Presize: distinct words are far fewer than bytes/6 in practice, and
// the grow path below covers any denser input.
let cap = 4096;
while (cap * 6 < n && cap < 524288) cap *= 2;
let mask = cap - 1;
let shift = 32 - Math.log2(cap);
let tab = new Int32Array(cap * 4); // per slot: offset+1, length, count, hash
const slots = []; // base index (slot*4) of each distinct word, for selection/rehash

function grow() {
  const old = tab;
  cap *= 2;
  mask = cap - 1;
  shift = 32 - Math.log2(cap);
  tab = new Int32Array(cap * 4);
  for (let s = 0; s < slots.length; s++) {
    const ob = slots[s];
    let j = Math.imul(old[ob + 3], 2654435761) >>> shift;
    while (tab[j * 4] !== 0) j = (j + 1) & mask;
    const nb = j * 4;
    tab[nb] = old[ob];
    tab[nb + 1] = old[ob + 1];
    tab[nb + 2] = old[ob + 2];
    tab[nb + 3] = old[ob + 3];
    slots[s] = nb;
  }
}

let i = 0;
while (i < n) {
  let b = u[i];
  if (b < 97 || b > 122) {
    i++;
    continue;
  }
  const start = i;
  let h = 0;
  while (i < n) {
    b = u[i];
    if (b < 97 || b > 122) break;
    h = ((h << 5) - h + b) | 0;
    i++;
  }
  const len = i - start;

  // Probe by slot base directly (base = slot*4): stepping to the next
  // slot is base += 4 with one wrap check, no multiply per probe.
  let base = (Math.imul(h, 2654435761) >>> shift) * 4;
  let tabEnd = cap * 4;
  for (;;) {
    const stored = tab[base];
    if (stored === 0) {
      if (slots.length * 10 >= cap * 7) {
        grow();
        tabEnd = cap * 4;
        base = (Math.imul(h, 2654435761) >>> shift) * 4;
        continue;
      }
      tab[base] = start + 1;
      tab[base + 1] = len;
      tab[base + 2] = 1;
      tab[base + 3] = h;
      slots.push(base);
      break;
    }
    if (tab[base + 3] === h && tab[base + 1] === len) {
      const other = stored - 1;
      let equal = true;
      for (let k = 0; k < len; k++) {
        if (u[other + k] !== u[start + k]) {
          equal = false;
          break;
        }
      }
      if (equal) {
        tab[base + 2]++;
        break;
      }
    }
    base += 4;
    if (base === tabEnd) base = 0;
  }
}

// Byte-order comparison of two words in the buffer; a word that begins
// another comes first (shorter length wins after an equal prefix).
function cmpWords(o1, l1, o2, l2) {
  const m = l1 < l2 ? l1 : l2;
  for (let k = 0; k < m; k++) {
    const d = u[o1 + k] - u[o2 + k];
    if (d !== 0) return d;
  }
  return l1 - l2;
}

// Keep the best ten [offset, length, count], sorted by count desc then
// word asc. Most distinct words are rejected by the count check alone.
const top = [];
for (let s = 0; s < slots.length; s++) {
  const base = slots[s];
  const off = tab[base] - 1;
  const len = tab[base + 1];
  const count = tab[base + 2];
  if (top.length === 10) {
    const last = top[9];
    if (count < last[2]) continue;
    if (count === last[2] && cmpWords(off, len, last[0], last[1]) > 0) continue;
  }
  let k = top.length < 10 ? top.length : 9;
  while (k > 0) {
    const p = top[k - 1];
    if (p[2] > count) break;
    if (p[2] === count && cmpWords(p[0], p[1], off, len) < 0) break;
    k--;
  }
  top.splice(k, 0, [off, len, count]);
  if (top.length > 10) top.pop();
}

let out = '';
for (let t = 0; t < top.length; t++) {
  const e = top[t];
  out += buf.toString('latin1', e[0], e[0] + e[1]) + ' ' + e[2] + '\n';
}
fs.writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', out);

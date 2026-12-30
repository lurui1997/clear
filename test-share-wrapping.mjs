import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("./app.js", import.meta.url), "utf8");
const start = source.indexOf("  function wrapText(");
const end = source.indexOf("  function drawShareCard(", start);
assert.ok(start >= 0 && end > start);

function wrap(text, fallback = false) {
  const context = {
    Intl: fallback ? undefined : Intl,
    ctx: { measureText: (s) => ({ width: Array.from(new Intl.Segmenter().segment(s)).length }) }
  };
  return Array.from(vm.runInNewContext(
    source.slice(start, end) + ";wrapText(ctx, " + JSON.stringify(text) + ", 1);",
    context
  ));
}

test("share cards keep emoji and combining characters together", () => {
  assert.deepEqual(wrap("中😀👨‍👩‍👧‍👦é文"), ["中", "😀", "👨‍👩‍👧‍👦", "é", "文"]);
  assert.deepEqual(wrap(""), []);
});

test("share cards preserve code points without Intl.Segmenter", () => {
  const context = {
    Intl: undefined,
    ctx: { measureText: (s) => ({ width: Array.from(s).length }) }
  };
  const result = vm.runInNewContext(source.slice(start, end) + ';wrapText(ctx, "中😀文", 1);', context);
  assert.deepEqual(Array.from(result), ["中", "😀", "文"]);
});

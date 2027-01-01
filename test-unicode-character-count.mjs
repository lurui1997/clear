import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const ctx = {};
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL("./draft.js", import.meta.url), "utf8"), ctx);

test("draft length counts Unicode code points", () => {
  const { charLen } = ctx.XieQingChuDraft;
  assert.equal(charLen("你好😀"), 3);
  assert.equal(charLen("  a\n b  "), 3);
  assert.equal(charLen("𠮷"), 1);
  assert.equal(charLen(""), 0);
  assert.equal(charLen(null), 0);
});

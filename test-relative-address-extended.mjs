import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import vm from "vm";

const code = fs.readFileSync(new URL("./draft.js", import.meta.url), "utf8");
const ctx = { window: {}, globalThis: {} };
ctx.globalThis = ctx;
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(code, ctx);
const Draft = ctx.XieQingChuDraft;

test("干妈, 后妈, and 大妈 are addressed by their own name", () => {
  for (const who of ["干妈", "后妈", "大妈"]) {
    assert.equal(Draft.shortAddress(who, "balanced"), who + "，", who);
    assert.equal(Draft.shortAddress(who, "direct"), who + "，", who);
  }
});

test("parents are still addressed as 爸、妈", () => {
  assert.equal(Draft.shortAddress("老妈", "balanced"), "爸、妈，");
  assert.equal(Draft.shortAddress("我妈", "balanced"), "妈，");
  assert.equal(Draft.shortAddress("爸妈", "direct"), "爸、妈：");
});

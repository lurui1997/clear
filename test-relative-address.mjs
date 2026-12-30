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

test("relatives whose names contain 妈 are addressed by their own name", () => {
  for (const who of ["姑妈", "姨妈", "舅妈", "大姑妈", "姨妈家"]) {
    assert.equal(Draft.shortAddress(who, "balanced"), who + "，", who);
  }
});

test("parents and family are still addressed as 爸、妈", () => {
  assert.equal(Draft.shortAddress("爸妈", "balanced"), "爸、妈，");
  assert.equal(Draft.shortAddress("父母", "direct"), "爸、妈：");
  assert.equal(Draft.shortAddress("家人", "balanced"), "爸、妈，");
  assert.equal(Draft.shortAddress("妈妈", "balanced"), "妈妈，");
});

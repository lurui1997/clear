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

test("a greeting written after a comma is recognized", () => {
  assert.equal(Draft.alreadyHasGreeting("姑妈，你好，上次借的书我下周还你。"), true);
  assert.equal(Draft.alreadyHasGreeting("李老师，您好，想请教一个问题。"), true);
  const out = Draft.buildDraft(
    { mess: "姑妈，你好，上次借的书我下周还你，谢谢你一直照顾我。", to: "姑妈" },
    "balanced"
  );
  assert.equal(out.startsWith("姑妈，姑妈"), false, out);
  assert.equal(out, "姑妈，你好，上次借的书我下周还你，谢谢你一直照顾我。");
});

test("text without a greeting still gets an address", () => {
  assert.equal(Draft.alreadyHasGreeting("上次借的书我下周还你。"), false);
  const out = Draft.buildDraft({ mess: "上次借的书我下周还你，谢谢你一直照顾我，真的很感激。", to: "姑妈" }, "balanced");
  assert.equal(out.startsWith("姑妈，"), true, out);
});

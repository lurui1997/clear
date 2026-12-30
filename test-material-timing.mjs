import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const context = { window: {} };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(new URL("./draft.js", import.meta.url), "utf8"), context);

const cases = [
  {
    "input": "今天没法改材料，日程排满了",
    "includes": [
      "今天",
      "改材料"
    ],
    "excludes": [
      "周末"
    ]
  },
  {
    "input": "明天没空改材料 请找别人",
    "includes": [
      "明天",
      "找别人"
    ],
    "excludes": [
      "周末"
    ]
  },
  {
    "input": "周末没空改材料 最近加班",
    "includes": [
      "周末",
      "加班"
    ],
    "excludes": [
      "连续加班好久"
    ]
  },
  {
    "input": "周末帮不上改材料 连续加班好久",
    "includes": [
      "周末改材料的事",
      "连续加班好久"
    ]
  }
];
for (const c of cases) {
  test(c.input, () => {
    const out = context.XieQingChuDraft.cleanBody(c.input);
    if (c.equals !== undefined) assert.equal(out, c.equals);
    for (const s of c.includes || []) assert.ok(out.includes(s), out);
    for (const s of c.excludes || []) assert.ok(!out.includes(s), out);
  });
}

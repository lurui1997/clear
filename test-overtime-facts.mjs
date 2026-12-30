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
    "input": "这周末加班 真的累",
    "includes": [
      "这周末",
      "加班",
      "累"
    ],
    "excludes": [
      "家里有事"
    ]
  },
  {
    "input": "家里有事 加班 去不了",
    "includes": [
      "家里有事",
      "加班",
      "去不了"
    ],
    "excludes": [
      "这周末"
    ]
  },
  {
    "input": "这周末家里有事 加班 去不了",
    "includes": [
      "去不了"
    ],
    "excludes": [
      "累"
    ]
  },
  {
    "input": "这周末家里有事 加班 累 顶一下",
    "equals": "这周末家里有事，加上最近连续加班，真的有点累。能不能先找别人顶一下？"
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

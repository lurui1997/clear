import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("./app.js", import.meta.url), "utf8");
const start = source.indexOf("  async function copyText(");
const end = source.indexOf("  function resetFormFields(", start);
assert.ok(start >= 0 && end > start);

async function copy(mode) {
  const feedback = { textContent: "" };
  const children = new Set();
  const context = {
    $: () => feedback,
    navigator: mode === "clipboard"
      ? { clipboard: { writeText: async () => {} } }
      : {},
    document: {
      createElement: () => ({ style: {}, setAttribute() {}, select() {} }),
      body: {
        appendChild: (node) => children.add(node),
        removeChild: (node) => children.delete(node)
      },
      execCommand() {
        if (mode === "throw") throw new Error("copy error");
        return mode === "success";
      }
    }
  };
  vm.runInNewContext(source.slice(start, end) + "\ncopyText(\"hello\");", context);
  // Allow the asynchronous copy operation to finish.
  await new Promise((resolve) => setImmediate(resolve));
  return { feedback: feedback.textContent, remaining: children.size };
}

test("reports successful clipboard and fallback copies", async () => {
  for (const mode of ["clipboard", "success"]) {
    const result = await copy(mode);
    assert.match(result.feedback, /^已复制/);
    assert.equal(result.remaining, 0);
  }
});

test("reports failed fallback copies and removes temporary elements", async () => {
  for (const mode of ["failure", "throw"]) {
    const result = await copy(mode);
    assert.match(result.feedback, /^复制失败/);
    assert.equal(result.remaining, 0);
  }
});

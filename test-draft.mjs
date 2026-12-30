/**
 * Local verification for draft.js — run: node test-draft.mjs
 * Asserts near-golden sendable paragraphs (facts + shape), not just forbidden words.
 */
import fs from "fs";
import vm from "vm";

function load(path) {
  const code = fs.readFileSync(path, "utf8");
  const ctx = { window: {}, globalThis: {} };
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return ctx;
}

const root = new URL(".", import.meta.url).pathname;
const ch = load(root + "challenges.js");
const dr = load(root + "draft.js");
const Draft = dr.XieQingChuDraft || dr.window.XieQingChuDraft;
const Challenges = ch.XieQingChuChallenges || ch.window.XieQingChuChallenges;

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL:", msg);
    failed += 1;
    return false;
  }
  console.log("ok:", msg);
  return true;
}

function forbid(text, needles, label) {
  for (const n of needles) {
    assert(!String(text).includes(n), `${label} must not contain 「${n}」\nGOT:\n${text}`);
  }
}

function periodCount(text) {
  return (String(text).match(/。/g) || []).length;
}

function assertNearGolden(out, gold, label, opts = {}) {
  const o = String(out || "").trim();
  const g = String(gold || "").trim();
  console.log(`\n=== ${label} ===\nOUT:\n${o}\nGOLD:\n${g}\n`);
  if (o === g) {
    assert(true, `${label} exact golden`);
    return;
  }
  const must = opts.must || [];
  const ban = opts.ban || [];
  const maxPeriods = opts.maxPeriods != null ? opts.maxPeriods : periodCount(g) + 1;
  for (const p of must) {
    assert(o.includes(p), `${label} must include 「${p}」`);
  }
  forbid(o, ban, label);
  assert(!/^(就是|而且|所以)/.test(o), `${label} must not start with 就是/而且/所以`);
  assert(!/(?:^|[。！？])\s*(就是|而且|所以)/.test(o), `${label} no sentence starting with 就是/而且/所以`);
  assert(periodCount(o) <= maxPeriods, `${label} period salad? got ${periodCount(o)} 。 (max ${maxPeriods})\n${o}`);
  // orphan noun-phrase sentences
  assert(!/这份报告。/.test(o), `${label} no orphan 「这份报告。」`);
  assert(!/周末改材料的事。/.test(o), `${label} no orphan 「周末改材料的事。」`);
  // rough similarity: shared chars ratio
  const setG = new Set([...g.replace(/\s/g, "")]);
  const shared = [...o.replace(/\s/g, "")].filter((c) => setG.has(c)).length;
  const ratio = shared / Math.max(1, g.replace(/\s/g, "").length);
  assert(ratio >= (opts.minRatio || 0.82), `${label} golden similarity ${ratio.toFixed(3)} < threshold`);
  assert(Math.abs(o.length - g.length) <= (opts.maxLenDiff || 18), `${label} length drift ${o.length} vs gold ${g.length}`);
}

const FORBIDDEN = [
  "我也担心",
  "想跟你把这件事说清楚",
  "有件事想请你帮忙看一下",
  "有件事想跟你直说一下",
  "我想请你理解的是",
  "我真正希望的是：对方",
  "如果可以，麻烦您考虑一下；有什么需要我配合",
  "直属主管",
  "别觉得我不靠谱",
  "那个啰",
  "别生气",
];

const daily = Challenges.getDaily(new Date("2026-12-07T12:00:00+08:00"));
assert(daily.id === "h06", "today challenge is h06");

const GOLD = {
  TODAY:
    "合租室友，玄关老是堆满快递，进出都费劲。能不能收到就拿走，别长期堆在门口。这是真的挡路，也有安全隐患。",
  DELAY:
    "主管您好，这份报告因为家里临时有事耽误了两天，周五交不了。能不能延期到下周三？这几天我会加班把剩下的补完，不会再往后推。",
  DECLINE:
    "同事，周末改材料的事，我这次帮不上了。自己这周活已经排满，连续加班好久，真的撑不住。能不能先找别人？不是不想帮，关系还是照旧。",
  MESSY:
    "这周末家里有事，加上最近连续加班，真的有点累。能不能先找别人顶一下？要是实在找不到，我再看看。",
};

// 1) Today with seed (landing path)
{
  const out = Draft.buildDraft(
    {
      type: daily.type,
      mess: daily.messy,
      to: daily.seed.to,
      want: daily.seed.want,
      worry: daily.seed.worry,
    },
    "balanced",
    0
  );
  assertNearGolden(out, GOLD.TODAY, "TODAY", {
    must: ["合租室友", "玄关", "快递", "进出都费劲", "能不能收到就拿走", "挡路", "安全隐患"],
    ban: [...FORBIDDEN, "不是矫情", "我也担心被说"],
    maxPeriods: 3,
  });
  assert(!out.includes(daily.seed.worry), "TODAY worry never in body");
  assert(/堆满快递，进出/.test(out), "TODAY comma inside long clause");
}

// 1b) Today paste-only infer
{
  const inferred = Draft.inferFromPaste(daily.messy);
  const out = Draft.buildDraft(
    {
      type: inferred.type || daily.type,
      mess: daily.messy,
      to: inferred.to || daily.seed.to,
      want: inferred.want,
      worry: inferred.worry,
    },
    "balanced",
    0
  );
  assertNearGolden(out, GOLD.TODAY, "TODAY-infer", {
    must: ["玄关", "快递", "能不能", "挡路"],
    ban: FORBIDDEN,
    maxPeriods: 4,
    minRatio: 0.75,
  });
}

// 2) Delay report
{
  const mess =
    "那个报告啊……周五肯定交不了了 家里临时有点事耽误两天进度全拖了 你看能不能延到下周三啊 我这几天加班把剩下的补完 不会再往后推了 别觉得我不靠谱就行";
  const out = Draft.buildDraft(
    {
      type: "request",
      mess,
      to: "主管",
      want: "同意把报告延期到下周三提交",
      worry: "对方觉得我不靠谱，或者影响团队进度",
    },
    "balanced",
    0
  );
  assertNearGolden(out, GOLD.DELAY, "DELAY", {
    must: ["主管您好", "这份报告", "周五交不了", "下周三", "加班", "补完"],
    ban: [...FORBIDDEN, "不靠谱"],
    maxPeriods: 3,
  });
}

// 3) Decline
{
  const mess =
    "那个啰 周末改材料的事 我其实不是不想帮 就是自己这周活已经排满了 连续加班好久 真的撑不住 你看这次能不能先找别人 关系还是照旧哈 别生气";
  const out = Draft.buildDraft(
    {
      type: "decline",
      mess,
      to: "同事",
      want: "对方理解我这次没法帮忙，关系还能保持正常",
      worry: "直接拒绝会让对方觉得我不够义气",
    },
    "balanced",
    0
  );
  assertNearGolden(out, GOLD.DECLINE, "DECLINE", {
    must: ["同事", "周末改材料的事，我这次帮不上了", "排满", "加班", "撑不住", "能不能先找别人", "照旧"],
    ban: [...FORBIDDEN, "对方理解", "不够义气"],
    maxPeriods: 4,
  });
}

// 4) Already clear paste
{
  const mess =
    "主管您好，本周报告受家里临时事务影响，进度落后两天，周五无法按时提交。申请延期至下周三，期间我会加班补齐剩余部分，不再顺延。请您审批。";
  const inferred = Draft.inferFromPaste(mess);
  const out = Draft.buildDraft(
    {
      type: inferred.type || "request",
      mess,
      to: inferred.to || "主管",
      want: inferred.want,
      worry: inferred.worry,
    },
    "balanced",
    0
  );
  console.log("\n=== CLEAR ===\n", out, "\n");
  forbid(out, FORBIDDEN, "CLEAR");
  assert(out.includes("请您审批"), "CLEAR keeps 请您审批");
  assert(out.includes("下周三"), "CLEAR keeps 下周三");
  assert(Draft.charLen(out) <= Draft.charLen(mess) + 8, "CLEAR not lengthened");
  assert(out === mess || out.replace(/\s/g, "") === mess.replace(/\s/g, ""), "CLEAR nearly verbatim");
}

// 5) Messier paste
{
  const mess =
    "那个啰 其实我不是不想去 就是这周末家里有事 而且我已经连续加班好久了 真的有点累 / 你看能不能找别人先顶一下 要是实在找不到我再看看 别生气哈";
  const inferred = Draft.inferFromPaste(mess);
  const out = Draft.buildDraft(
    {
      type: inferred.type || "decline",
      mess,
      to: inferred.to,
      want: inferred.want,
      worry: inferred.worry,
    },
    "balanced",
    0
  );
  assertNearGolden(out, GOLD.MESSY, "MESSY", {
    must: ["这周末家里有事", "连续加班", "有点累", "找别人顶一下"],
    ban: [...FORBIDDEN.filter((x) => x !== "直属主管"), "不是不想去"],
    maxPeriods: 3,
  });
}


{
  const harbin = "客户在哈尔滨，材料还没寄到，周五交不了方案";
  const out = Draft.cleanBody(harbin, "balanced");
  assert(out.includes("哈尔滨"), "keeps 哈尔滨 instead of stripping 哈");
  assert(!out.includes("尔滨") || out.includes("哈尔滨"), "does not leave 尔滨");
  const filler = Draft.cleanBody("哈哈，那个报告周五交不了，能不能延到下周三", "balanced");
  assert(!filler.includes("哈哈"), "still drops laughter filler 哈哈");
}


{
  const name = Draft.cleanBody("客户叫嗯哼，材料还没到，周五交不了方案，能不能延后两天", "balanced");
  assert(name.includes("嗯哼"), "keeps 嗯哼 instead of stripping 嗯");
  const place = Draft.cleanBody("额尔古纳的材料还没到，周五交不了方案，能不能延后两天", "balanced");
  assert(place.includes("额尔古纳"), "keeps 额尔古纳 instead of stripping 额");
}

{
  const out = Draft.buildDraft({
    mess: "我已经完成了 design review 和 API testing，预计明天可以交付。麻烦你在 12 月 30 日前检查 一下结果，谢谢。",
  });
  assert(out.includes("design review"), "clear draft preserves English word spacing");
  assert(out.includes("API testing"), "clear draft preserves spacing between technical words");
}
{
  const out = Draft.cleanBody("保洁阿姨还没拿到门禁卡，能不能把备用卡给阿姨啊", "balanced");
  assert((out.match(/阿姨/g) || []).length === 2, "keeps 阿姨 when removing filler particles");
  assert(!out.includes("阿姨啊"), "still removes final filler 啊");
}
{
  const out = Draft.cleanBody("会议改到12/30，材料只完成了1/2 / 能不能再给我一天", "balanced");
  assert(out.includes("12/30"), "keeps numeric dates");
  assert(out.includes("1/2"), "keeps numeric fractions");
  assert(!out.includes(" / "), "still treats spaced slashes as separators");
}
{
  assert(Draft.shortAddress("爸爸", "balanced") === "爸爸，", "addresses father only");
  assert(Draft.shortAddress("妈妈", "direct") === "妈妈：", "addresses mother only in direct tone");
  assert(Draft.shortAddress("我的爸爸", "balanced") === "爸爸，", "handles possessive single-parent recipient");
  assert(Draft.shortAddress("爸妈", "balanced") === "爸、妈，", "keeps greeting for both parents");
  const out = Draft.buildDraft({ to: "妈妈", mess: "明天需要加班 / 晚上不能回家吃饭" }, "direct");
  assert(out.startsWith("妈妈："), "built draft addresses the selected parent");
}
{
  for (const word of ["余额", "金额", "差额", "份额"]) {
    const out = Draft.cleanBody(word + " 300 元，明天需要核对账单", "balanced");
    assert(out.includes(word), "keeps " + word + " before a number");
    assert(Draft.cleanBody("明天需要核对" + word, "balanced").includes(word), "keeps final " + word);
  }
  const filler = Draft.cleanBody("额，明天需要核对账单", "balanced");
  assert(!filler.includes("额"), "still removes standalone 额 filler");
}
{
  const number = Draft.cleanBody("项目编号 / 8 / 需要重新核对", "balanced");
  assert(number.includes("8"), "keeps a single-digit numeric value");
  const negative = Draft.cleanBody("我 / 不 / 同意这个安排", "balanced");
  assert(negative.includes("不"), "keeps a standalone negative answer");
  assert(negative.includes("我"), "keeps a standalone subject");
  const punctuation = Draft.cleanBody("明天需要核对账单 / ， / 请及时回复", "balanced");
  assert(!punctuation.includes("，，"), "still drops punctuation-only fragments");
}
{
  const links = ["https://example.com/docs/guide?a=1&b=2", "http://example.org/a/b", "www.example.com/info/page"];
  for (const link of links) {
    const out = Draft.cleanBody("详细资料在 " + link + " / 请及时查收", "balanced");
    assert(out.includes(link), "keeps complete link " + link);
  }
}
{
  const out = Draft.cleanBody("报告因为公司测试环境故障耽误了三天，周五交不了，能不能延到下周三", "balanced");
  assert(out.includes("公司测试环境故障"), "keeps the actual reason for a report delay");
  assert(out.includes("三天"), "keeps the actual delay duration");
  assert(!out.includes("家里"), "does not invent a family reason for a delay");

  const partial = Draft.cleanBody("报告还没完成，周五可以交一部分，想延期到下周四", "balanced");
  assert(partial.includes("周五可以交一部分"), "keeps partial Friday delivery");
  assert(partial.includes("下周四"), "keeps the requested extension date");

  const unknown = Draft.cleanBody("报告耽误了，周五交不了，能不能延到下周三", "balanced");
  assert(!unknown.includes("两天") && !unknown.includes("家里"), "does not invent an unspecified delay reason");
}
if (failed) {
  console.error(`\n${failed} assertion(s) failed.`);
  process.exit(1);
}
console.log("\nAll draft tests passed.");

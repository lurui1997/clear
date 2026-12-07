/**
 * 写清楚 v2 — client-side only.
 * Primary path: paste a draft you already wrote → one sendable paragraph.
 * Assembles strictly from provided words; never invents facts, names, or numbers.
 */
(function () {
  "use strict";

  const TYPE_LABELS = {
    request: "请求帮助",
    decline: "拒绝或划清界限",
    explain: "解释情况",
    apology: "道歉",
    negotiate: "协商",
    other: "其他",
  };

  const SITE_URL = "lurui1997.github.io/clear";
  const PRODUCT = "写清楚";

  const PRIVATE_EXAMPLES = {
    delay: {
      type: "request",
      mess: "主管你好啊，这周那个报告我周五交不了了……家里临时有点事耽误了两天，进度拖了。能不能延到下周三？我这几天会加班把剩下的补完，不会再往后推了。",
      to: "主管",
      want: "同意把报告延期到下周三提交",
      worry: "对方觉得我不靠谱，或者影响团队进度",
    },
    decline: {
      type: "decline",
      mess: "那个周末改材料的事，我这次真帮不上了。这周自己的活已经排满了，连续加班好几天，再撑也撑不住。不是不愿意帮，是这次实在没空，关系还是照旧哈。",
      to: "同事",
      want: "对方理解我这次没法帮忙，关系还能保持正常",
      worry: "直接拒绝会让对方觉得我不够义气",
    },
    family: {
      type: "explain",
      mess: "爸妈一直希望我回家乡找个稳定工作。我这边已经决定留在现在的城市，工作也刚有起色，想再坚持一两年。不是不听他们的，是觉得现在回去会打断自己刚铺开的路。想找个合适的时机说清楚。",
      to: "父母",
      want: "他们明白我暂时不回去的原因，少一些催促",
      worry: "他们会觉得我不孝顺，或者觉得我固执",
    },
    landlord: {
      type: "negotiate",
      mess: "卫生间的水龙头漏水已经一周了，地上经常积水，担心会渗到楼下。我上周微信里提过一次，还没修好。想再正式说一下，请尽快安排修理。",
      to: "房东",
      want: "尽快安排修好漏水的水龙头",
      worry: "拖太久把楼下也弄湿，责任说不清",
    },
  };

  const state = {
    mode: "private",
    source: "blank", // blank | paste | daily-demo | example | edited
    daily: null,
    type: null,
    mess: "",
    to: "",
    want: "",
    worry: "",
    guide: {},
    tone: "balanced",
    remixSeed: 0,
    result: null,
  };

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function showView(id) {
    $$(".view").forEach((el) => {
      const on = el.id === id;
      el.classList.toggle("hidden", !on);
      el.hidden = !on;
    });
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  }

  function trim(s) {
    return (s || "").replace(/\s+/g, " ").trim();
  }

  function hasText(s) {
    return trim(s).length > 0;
  }

  function firstSentence(text) {
    const t = trim(text);
    if (!t) return "";
    const m = t.match(/^[\s\S]{8,80}?[。！？；\n]/);
    if (m) return trim(m[0]).replace(/[；]$/, "。");
    if (t.length <= 60) return t.endsWith("。") ? t : t + "。";
    return t.slice(0, 48).replace(/[，、\s]+$/, "") + "……";
  }

  /**
   * Light inference from pasted text only.
   * Extracts labels/phrases that already appear in the text.
   * Never invents names, dates, amounts, or admissions.
   */
  function inferFromPaste(raw) {
    const text = trim(raw);
    const out = { type: null, to: "", want: "", worry: "" };
    if (!text) return out;

    // Recipient: only if an addressable role/name-like phrase appears near the start
    const head = text.slice(0, 40);
    // Use the exact matched phrase from the user's text — never expand labels.
    const toRes = [
      /直属主管|主管|领导|经理|老板/,
      /爸妈|父母|爸爸|妈妈/,
      /房东/,
      /合租室友|室友|合租/,
      /同事/,
      /朋友|好友/,
      /老师|导师|辅导员/,
    ];
    for (const re of toRes) {
      const m = head.match(re) || text.match(re);
      if (m) {
        out.to = m[0] === "合租" ? "室友" : m[0];
        // "合租" alone is a situation word; prefer 室友 only when 合租 appears as living context.
        if (m[0] === "合租") out.to = "室友";
        break;
      }
    }
    // If text starts with "X你好/您好" capture X only when short and already in text
    const greet = text.match(/^([\u4e00-\u9fffA-Za-z]{1,8})(你好|您好|，|：)/);
    if (!out.to && greet) out.to = greet[1];

    // Type from wording already present
    if (/对不起|抱歉|道歉|失误|发错/.test(text)) out.type = "apology";
    else if (/帮不上|没法帮|拒绝|不去了|不参与|不方便帮忙|真帮不上/.test(text)) out.type = "decline";
    else if (/能不能|可不可以|想请|申请|请假|延期|延到|帮忙看一下/.test(text)) out.type = "request";
    else if (/商量|协商|谈一下|希望谈到|安排修理|涨幅/.test(text)) out.type = "negotiate";
    else if (/想说清楚|解释|不是不|想说明|决定留/.test(text)) out.type = "explain";

    // Want: pull a request-like clause that already exists
    const wantMatch =
      text.match(/(?:能不能|可不可以|希望|想请你?们?|请(?:尽快|您|你)?)([^。！？\n]{4,36})/) ||
      text.match(/(?:我的请求是|我想|希望能)([^。！？\n]{4,36})/);
    if (wantMatch) {
      out.want = trim(wantMatch[0]).replace(/^[，、\s]+/, "");
    }

    // Worry: only if user wrote 担心/怕
    const worryMatch = text.match(/(?:担心|害怕|怕)([^。！？\n]{2,40})/);
    if (worryMatch) {
      out.worry = trim(worryMatch[0]);
    }

    return out;
  }

  function addressLine(to, tone) {
    const who = trim(to);
    if (!who) return "";
    if (/主管|领导|经理|老板/.test(who)) {
      return tone === "direct" ? who + "，您好。" : who + "您好，";
    }
    if (/爸|妈|父母|家里人|家人/.test(who)) {
      return tone === "direct" ? "爸、妈：" : "爸、妈，我想跟你们说一件事。";
    }
    if (/房东|商家|客服|物业|站点/.test(who)) {
      return tone === "gentle" ? who + "您好，" : who + "，您好。";
    }
    if (/同事|朋友|室友|学长|同学|好友/.test(who)) {
      return tone === "gentle" ? who + "，跟你说一声：" : who + "，";
    }
    return tone === "gentle" ? who + "，" : who + "：";
  }

  function closingLine(type, tone) {
    if (tone === "measured") {
      if (type === "apology") return "以上情况如实说明，也请您酌情理解。";
      if (type === "request") return "若方便，请您考虑；有需要我配合的地方，也请直接告知。";
      if (type === "decline") return "这次确实安排不过来；之后若有我力所能及的事，我们可以再商量。";
      if (type === "negotiate") return "希望我们能找到一个双方都可执行的安排。";
      if (type === "explain") return "我想先把情况说清楚，也愿意听你的想法。";
      return "以上是我想说明的，谢谢你抽出时间看完。";
    }
    if (type === "apology") {
      return tone === "direct" ? "以上情况如实说明，请您谅解。" : "给您添麻烦了，也谢谢您的理解。";
    }
    if (type === "request") {
      return tone === "direct" ? "请您考虑一下，方便时回复我即可。" : "如果可以，麻烦您考虑一下；有什么需要我配合的，也请直接告诉我。";
    }
    if (type === "decline") {
      return tone === "direct" ? "这次确实没法帮忙，之后有我力所能及的事再说。" : "这次实在帮不上，希望你能理解；关系还是照旧。";
    }
    if (type === "negotiate") {
      return tone === "direct" ? "请尽快处理，并告知安排。" : "麻烦尽快安排，有进展也请告诉我一声。";
    }
    if (type === "explain") {
      return tone === "direct" ? "我想把情况说清楚，也听听你们的想法。" : "我想先把想法说清楚，也希望你们能理解。";
    }
    return tone === "direct" ? "以上是我想说明的情况。" : "以上是我想说的，谢谢你看完。";
  }

  function softOpen(type, tone, to) {
    if (tone === "direct") return "";
    const plural = /爸|妈|父母|家里人|家人|你们/.test(trim(to || ""));
    const you = plural ? "你们" : "你";
    if (tone === "measured") {
      if (type === "apology") return "想就这件事向" + you + "说明，并致歉。";
      if (type === "decline") return "有件事想跟" + you + "说明一下边界。";
      if (type === "request") return "有件事想请" + you + "帮忙看一下是否可行。";
      if (type === "negotiate") return "有个安排想跟" + you + "商量一个双方都方便的做法。";
      if (type === "explain") return "想把这件事的来龙去脉跟" + you + "说清楚。";
      return "想跟" + you + "说明一件事。";
    }
    if (type === "apology") return "我想就这件事向" + you + "说明并道歉。";
    if (type === "decline") return "有件事想跟" + you + "直说一下。";
    if (type === "request") return "有件事想请" + you + "帮忙看一下。";
    if (type === "negotiate") return "有个问题想跟" + you + "确认并协商一下。";
    if (type === "explain") return "想跟" + you + "把这件事说清楚。";
    return "想跟" + you + "说明一件事。";
  }

  function softenBody(body, tone) {
    let b = body;
    if (tone === "gentle") {
      b = b
        .replace(/实在没办法/g, "这次确实有些困难")
        .replace(/必须/g, "希望能")
        .replace(/立刻|马上/g, "尽快");
    } else if (tone === "direct") {
      b = b
        .replace(/有点不太方便/g, "不方便")
        .replace(/能不能麻烦/g, "请")
        .replace(/希望您理解/g, "请您理解");
    } else if (tone === "measured") {
      b = b
        .replace(/必须马上/g, "希望尽快")
        .replace(/绝对不行/g, "这次确实有困难")
        .replace(/你应该/g, "希望可以");
    }
    return b;
  }

  function buildCore(data) {
    const bits = [];
    if (data.type && TYPE_LABELS[data.type]) {
      bits.push("这是一次「" + TYPE_LABELS[data.type] + "」。");
    }
    const lead = firstSentence(data.mess);
    if (lead) bits.push(lead);
    else bits.push("还没有写下具体内容。");
    return bits.join("");
  }

  function buildWant(data) {
    if (hasText(data.want)) {
      return trim(data.want).replace(/[。！？]?$/, "") + "。";
    }
    if (data.type === "request") return "希望对方给予帮助或配合（以正文为准）。";
    if (data.type === "decline") return "希望对方理解界限，这次不必勉强。";
    if (data.type === "apology") return "希望对方了解情况，并接受歉意。";
    if (data.type === "negotiate") return "希望双方就问题达成可执行的安排。";
    if (data.type === "explain") return "希望对方理解处境或决定。";
    if (hasText(data.mess)) return "以正文里表达的诉求为准。";
    return "尚未写明。";
  }

  function buildOther(data) {
    if (!hasText(data.worry)) return null;
    return "根据提到的担心：" + trim(data.worry).replace(/[。！？]?$/, "") + "。说明时可以主动提到已考虑到这一点。";
  }

  function buildCare(data) {
    const tips = [];
    if (hasText(data.worry)) tips.push("发送前可再读一遍，确认没有过度承诺或指责。");
    if (data.type === "decline") tips.push("拒绝时把「这次不行」说清楚即可，不必过度解释或自我贬低。");
    if (data.type === "apology") tips.push("道歉聚焦能确认的事实与补救，避免替对方下结论。");
    if (data.type === "negotiate" || data.type === "request") {
      tips.push("请求尽量具体（时间、范围），并留下对方可以说「不」的空间。");
    }
    if (data.type === "explain" && /家人|父母|爸|妈/.test(data.to + data.mess)) {
      tips.push("跟亲近的人说明决定时，先讲事实与感受，再谈结论。");
    }
    if (!tips.length) return null;
    return tips.slice(0, 2).join("");
  }

  function alreadyHasGreeting(text) {
    const t = trim(text);
    if (!t) return false;
    // Leading greeting / address already present — do not prepend another.
    return /^(?:[一-鿿A-Za-z0-9]{1,12})?(?:你好|您好|嗨|哈喽)|^(?:爸|妈|父母)|^(?:[一-鿿]{1,8})(?:，|：)/.test(t);
  }

  function buildDraft(data, tone, remixSeed) {
    const lines = [];
    let body = trim(data.mess);
    const hasGreet = alreadyHasGreeting(body);
    if (!hasGreet) {
      const addr = addressLine(data.to, tone);
      if (addr) lines.push(addr);
      const open = softOpen(data.type, tone, data.to);
      if (open) lines.push(open);
    }

    if (body) {
      body = softenBody(body, tone);
      if (remixSeed && remixSeed > 0) {
        const chunks = body
          .split(/([。！？\n]+)/)
          .reduce((acc, cur, i, arr) => {
            if (i % 2 === 0 && trim(cur)) {
              const punct = arr[i + 1] || "。";
              acc.push(trim(cur) + (/[。！？]/.test(punct) ? punct.replace(/\n/g, "") : "。"));
            }
            return acc;
          }, []);
        if (chunks.length >= 2) {
          const a = chunks.slice();
          const n = remixSeed % a.length;
          body = a.slice(n).concat(a.slice(0, n)).join("");
        }
      }
      if (!/[。！？]$/.test(body)) body += "。";
      lines.push(body);
    }

    if (hasText(data.want)) {
      const want = trim(data.want).replace(/[。！？]?$/, "");
      // Avoid duplicating if want text is already clearly inside body
      if (body.indexOf(want) === -1) {
        const third = /^(对方|他们|她们|他|她|父母|爸妈)/.test(want);
        if (third) {
          if (tone === "direct") lines.push("我希望：" + want + "。");
          else if (tone === "gentle") lines.push("如果可以，我希望：" + want + "。");
          else if (tone === "measured") lines.push("我的期望是：" + want + "。");
          else lines.push("我真正希望的是：" + want + "。");
        } else if (tone === "direct") lines.push("我的请求是：" + want + "。");
        else if (tone === "gentle") lines.push("如果可以，我希望：" + want + "。");
        else if (tone === "measured") lines.push("我想请你考虑的是：" + want + "。");
        else lines.push("我想请你理解的是：" + want + "。");
      }
    }

    if (hasText(data.worry) && tone !== "direct") {
      const w = trim(data.worry).replace(/^担心/, "").replace(/[。！？]?$/, "");
      if (body.indexOf(w) === -1) {
        lines.push("我也担心" + w + "，所以想提前说明。");
      }
    } else if (hasText(data.worry) && tone === "direct") {
      const w = trim(data.worry).replace(/^担心/, "").replace(/[。！？]?$/, "");
      if (body.indexOf(w) === -1) {
        lines.push("另外补充一点：我担心" + w + "。");
      }
    }

    Object.keys(data.guide || {}).forEach((k) => {
      const v = trim(data.guide[k]);
      if (v) lines.push(v.endsWith("。") ? v : v + "。");
    });

    lines.push(closingLine(data.type, tone));
    return lines.filter(Boolean).join("\n");
  }

  function buildNextSteps(data) {
    const steps = [];
    steps.push("通读一遍，删掉任何不确定、或对方无法核实的句子。");
    if (hasText(data.to)) steps.push("选一个对方较容易接收的渠道与时机发送。");
    else steps.push("确认接收对象与发送渠道，再发出去。");
    if (data.type === "request" || data.type === "negotiate") {
      steps.push("发送后给对方一点回复时间。");
    } else if (data.type === "decline") {
      steps.push("发出后不必反复解释；若对方追问，可简短重申边界。");
    } else if (data.type === "apology") {
      steps.push("若提到了补救行动，按写下的内容执行往往更有用。");
    } else {
      steps.push("发出后，把对方的回应也记下来，方便下次说得更准。");
    }
    return steps.slice(0, 3);
  }

  function needsGuide(data) {
    const gaps = [];
    if (!hasText(data.want)) {
      gaps.push({ id: "want", prompt: "你希望对方明白或做到什么？", placeholder: "一句话就够" });
    }
    if (!hasText(data.to)) {
      gaps.push({ id: "to", prompt: "这话主要是写给谁的？", placeholder: "比如：主管、父母、房东" });
    }
    return gaps.slice(0, 2);
  }

  function collectForm() {
    state.mess = $("#input-mess").value;
    state.to = $("#input-to").value;
    state.want = $("#input-want").value;
    state.worry = $("#input-worry").value;
  }

  function composeResult(data) {
    const seed = state.remixSeed || 0;
    return {
      core: buildCore(data),
      want: buildWant(data),
      other: buildOther(data),
      care: buildCare(data),
      drafts: {
        balanced: buildDraft(data, "balanced", seed),
        gentle: buildDraft(data, "gentle", seed),
        direct: buildDraft(data, "direct", seed),
        measured: buildDraft(data, "measured", seed),
      },
      next: buildNextSteps(data),
      messy: trim(data.mess),
    };
  }

  function polishedOneLiner() {
    const draft = ($("#out-draft") && $("#out-draft").value) || "";
    const parts = draft
      .split(/\n+/)
      .map(trim)
      .filter(Boolean)
      .filter((p) => !/^(爸、妈|合租|同事|朋友|房东|主管|导师|辅导员)/.test(p) || p.length > 18);
    let pick = "";
    for (const p of parts) {
      if (/谢谢|请您考虑|以上是|关系还是照旧|方便时回复/.test(p)) continue;
      if (p.length >= 12) {
        pick = p;
        break;
      }
    }
    if (!pick && parts.length) pick = parts[Math.min(1, parts.length - 1)];
    if (pick) {
      const line = firstSentence(pick);
      if (line && line.length >= 8) return line.replace(/……$/, "。");
    }
    if (hasText(state.want)) return trim(state.want).replace(/[。！？]?$/, "") + "。";
    return firstSentence(state.mess) || "我把难事写清楚了。";
  }

  function syncChips() {
    $$(".chip").forEach((chip) => {
      const on = chip.getAttribute("data-type") === state.type;
      chip.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function fillFormFromState() {
    $("#input-mess").value = state.mess || "";
    $("#input-to").value = state.to || "";
    $("#input-want").value = state.want || "";
    $("#input-worry").value = state.worry || "";
    syncChips();
    updateWriteButton();
  }

  function setDetailsOpen(open) {
    const d = $("#more-details");
    if (d) d.open = !!open;
  }

  function renderResult() {
    const r = state.result;
    if (!r) return;

    const isDemo = state.source === "daily-demo" || state.source === "example";
    const kicker = $("#result-kicker");
    if (state.mode === "daily" && state.daily) {
      kicker.textContent = "今日难事 · " + state.daily.title;
    } else if (state.source === "paste") {
      kicker.textContent = "来自你粘贴的草稿";
    } else if (state.source === "example") {
      kicker.textContent = "示例整理";
    } else {
      kicker.textContent = "";
    }

    $("#result-title").textContent = "可以发出去的一版";
    $("#result-sub").textContent = isDemo
      ? "这是示例整理。可直接看怎么写；也可点「换成我的说法」。"
      : "只重组了你写过的话，没有额外编造。复制后自己决定是否发送。";

    const draft = r.drafts[state.tone] || r.drafts.balanced;
    $("#out-draft").value = draft;
    $("#out-draft-preview").textContent = draft;
    $("#out-messy").textContent = r.messy || "（暂无原文）";
    $("#out-core").textContent = r.core;
    $("#out-want").textContent = r.want;

    const otherCard = $("#card-other");
    if (r.other) {
      otherCard.classList.remove("hidden");
      otherCard.hidden = false;
      $("#out-other").textContent = r.other;
    } else {
      otherCard.classList.add("hidden");
      otherCard.hidden = true;
    }

    const careCard = $("#card-care");
    if (r.care) {
      careCard.classList.remove("hidden");
      careCard.hidden = false;
      $("#out-care").textContent = r.care;
    } else {
      careCard.classList.add("hidden");
      careCard.hidden = true;
    }

    $$(".tone-btn").forEach((btn) => {
      const on = btn.getAttribute("data-tone") === state.tone;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });

    const ol = $("#out-next");
    ol.innerHTML = "";
    r.next.forEach((step) => {
      const li = document.createElement("li");
      li.textContent = step;
      ol.appendChild(li);
    });

    $("#copy-feedback").textContent = "";
    setDetailsOpen(false);

    const makeMine = $("#make-mine-block");
    if (isDemo) {
      makeMine.hidden = false;
      makeMine.querySelector("button").textContent = "换成我的说法";
      $(".make-mine-hint", makeMine).textContent = "会带上示例原文，改几个字再整理。";
    } else if (state.source === "edited" || state.source === "paste") {
      makeMine.hidden = false;
      makeMine.querySelector("button").textContent = "返回修改原文";
      $(".make-mine-hint", makeMine).textContent = "回到编辑框，改完再整理。";
    } else {
      makeMine.hidden = true;
    }

    const shareLead = $("#share-lead");
    shareLead.textContent =
      state.mode === "daily" ? "今日练习卡默认不含长文。" : "默认不带私人正文。";

    const back = $("#btn-result-back");
    if (state.source === "paste") {
      back.setAttribute("data-action", "back-landing");
      back.textContent = "← 返回";
    } else if (state.source === "daily-demo" || state.source === "example") {
      back.setAttribute("data-action", "back-landing");
      back.textContent = "← 返回";
    } else {
      back.setAttribute("data-action", "back-write");
      back.textContent = "← 返回修改";
    }

    const improve = $("#improve-block");
    const gaps = needsGuide(state);
    if (gaps.length && !isDemo) {
      improve.hidden = false;
    } else {
      improve.hidden = true;
    }
  }

  function renderGuide(gaps) {
    const box = $("#guide-questions");
    box.innerHTML = "";
    gaps.forEach((g) => {
      const wrap = document.createElement("div");
      wrap.className = "guide-q";
      const p = document.createElement("p");
      p.textContent = g.prompt;
      const ta = document.createElement("textarea");
      ta.className = "textarea";
      ta.rows = 2;
      ta.id = "guide-" + g.id;
      ta.dataset.guideId = g.id;
      ta.placeholder = g.placeholder || "";
      wrap.appendChild(p);
      wrap.appendChild(ta);
      box.appendChild(wrap);
    });
  }

  function readGuideAnswers() {
    $$("#guide-questions textarea").forEach((ta) => {
      const id = ta.dataset.guideId;
      const v = trim(ta.value);
      if (!v) return;
      if (id === "to") state.to = v;
      else if (id === "want") state.want = v;
      else state.guide[id] = v;
    });
    if (hasText(state.to)) $("#input-to").value = state.to;
    if (hasText(state.want)) $("#input-want").value = state.want;
  }

  function updateWriteButton() {
    const ok = trim($("#input-mess").value).length >= 1;
    $("#btn-clarify").disabled = !ok;
    const len = trim($("#input-mess").value).length;
    const hint = $("#mess-hint");
    if (!hint) return;
    if (len === 0) hint.textContent = "有字就能整理";
    else hint.textContent = "可以点整理了";
  }

  function updatePasteButton() {
    const ok = trim($("#input-paste").value).length >= 1;
    $("#btn-paste").disabled = !ok;
  }

  function fullExportText() {
    const r = state.result;
    if (!r) return "";
    const draft = $("#out-draft").value;
    const parts = ["【原文】", r.messy || "", "", "【核心】", r.core, "", "【想要的】", r.want];
    if (r.other) parts.push("", "【对方可能在意的】", r.other);
    if (r.care) parts.push("", "【分寸】", r.care);
    parts.push("", "【可发送】", draft, "", "【下一步】");
    r.next.forEach((s, i) => parts.push(i + 1 + ". " + s));
    parts.push("", "—— 由「写清楚」在本地整理，内容未上传。");
    return parts.join("\n");
  }

  async function copyText(text, okMsg) {
    const feedback = $("#copy-feedback");
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      feedback.textContent = okMsg || "已复制，可以粘贴发出去。";
    } catch (e) {
      feedback.textContent = "复制失败，请手动选中后复制。";
    }
  }

  function resetFormFields() {
    state.type = null;
    state.mess = "";
    state.to = "";
    state.want = "";
    state.worry = "";
    state.guide = {};
    state.tone = "balanced";
    state.remixSeed = 0;
    state.result = null;
    state.source = "blank";
    fillFormFromState();
    const opt = $("#optional-block");
    if (opt) opt.open = false;
  }

  function applyPayload(payload, meta) {
    state.type = payload.type || null;
    state.mess = payload.mess || payload.messy || "";
    state.to = payload.to || (payload.seed && payload.seed.to) || "";
    state.want = payload.want || (payload.seed && payload.seed.want) || "";
    state.worry = payload.worry || (payload.seed && payload.seed.worry) || "";
    state.guide = {};
    state.tone = "balanced";
    state.remixSeed = 0;
    state.mode = meta.mode;
    state.source = meta.source;
    if (meta.daily !== undefined) state.daily = meta.daily;
  }

  function goResultFromState() {
    state.result = composeResult(state);
    renderResult();
    showView("view-result");
  }

  function fromPaste() {
    const raw = $("#input-paste").value;
    if (!trim(raw)) return;
    const inferred = inferFromPaste(raw);
    applyPayload(
      {
        type: inferred.type,
        mess: raw,
        to: inferred.to,
        want: inferred.want,
        worry: inferred.worry,
      },
      { mode: "private", source: "paste", daily: null }
    );
    goResultFromState();
  }

  function previewDaily() {
    const daily =
      state.daily ||
      (window.XieQingChuChallenges && window.XieQingChuChallenges.getDaily(new Date()));
    if (!daily || !daily.messy) return;
    applyPayload(
      {
        type: daily.type,
        mess: daily.messy,
        to: daily.seed && daily.seed.to,
        want: daily.seed && daily.seed.want,
        worry: daily.seed && daily.seed.worry,
      },
      { mode: "daily", source: "daily-demo", daily: daily }
    );
    goResultFromState();
  }

  function applyExample(key) {
    const ex = PRIVATE_EXAMPLES[key];
    if (!ex) return;
    applyPayload(ex, { mode: "private", source: "example", daily: null });
    goResultFromState();
  }

  function enterWriteBlank() {
    resetFormFields();
    state.mode = "private";
    state.source = "blank";
    state.daily = null;
    $("#write-mode-hint").textContent = "私人";
    $("#write-title").textContent = "先随便写一句也行";
    $("#write-sub").textContent = "不用填完。有字就能整理。";
    const banner = $("#daily-banner");
    banner.classList.add("hidden");
    banner.hidden = true;
    showView("view-write");
    setTimeout(() => $("#input-mess").focus(), 50);
  }

  function makeMine() {
    fillFormFromState();
    const opt = $("#optional-block");
    if (opt && (state.to || state.want || state.worry || state.type)) opt.open = true;

    if (state.mode === "daily" && state.daily) {
      $("#write-mode-hint").textContent = "今日";
      $("#write-title").textContent = "改成你的说法";
      $("#write-sub").textContent = "框里是今天的示例原文，改几个字再整理就行。";
      const banner = $("#daily-banner");
      banner.classList.remove("hidden");
      banner.hidden = false;
      $("#write-daily-title").textContent = state.daily.title;
    } else {
      $("#write-mode-hint").textContent = "私人";
      $("#write-title").textContent = state.source === "paste" ? "改你粘贴的原文" : "改成你的说法";
      $("#write-sub").textContent = "改完点整理即可。";
      const banner = $("#daily-banner");
      banner.classList.add("hidden");
      banner.hidden = true;
    }
    state.source = "edited";
    showView("view-write");
    updateWriteButton();
    setTimeout(() => {
      $("#input-mess").focus();
      const v = $("#input-mess").value;
      $("#input-mess").setSelectionRange(v.length, v.length);
    }, 50);
  }

  function renderLanding() {
    const api = window.XieQingChuChallenges;
    if (!api) return;
    const daily = api.getDaily(new Date());
    state.daily = daily;
    $("#landing-date").textContent = api.formatDate(new Date());
    $("#daily-title").textContent = daily.title;
    const scene = $("#daily-scene");
    if (scene) scene.textContent = daily.scene || "";

    // Live proof: assemble today's sendable paragraph from baked-in messy sample only.
    const messyEl = $("#landing-messy");
    const clearEl = $("#landing-clear");
    if (messyEl && clearEl && daily.messy) {
      messyEl.textContent = daily.messy;
      const payload = {
        type: daily.type,
        mess: daily.messy,
        to: (daily.seed && daily.seed.to) || "",
        want: (daily.seed && daily.seed.want) || "",
        worry: (daily.seed && daily.seed.worry) || "",
        guide: {},
      };
      clearEl.textContent = buildDraft(payload, "balanced", 0);
    }
    updatePasteButton();
  }

  function wrapText(ctx, text, maxWidth) {
    const chars = String(text || "").split("");
    const lines = [];
    let line = "";
    for (let i = 0; i < chars.length; i++) {
      const test = line + chars[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = chars[i];
      } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }

  function drawShareCard(opts) {
    const canvas = $("#share-canvas");
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = "#f7f1e6";
    ctx.fillRect(0, 0, W, H);
    const grad = ctx.createLinearGradient(0, 0, 0, 420);
    grad.addColorStop(0, "rgba(107, 79, 58, 0.08)");
    grad.addColorStop(1, "rgba(247, 241, 230, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 420);
    ctx.strokeStyle = "rgba(42, 39, 34, 0.12)";
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, W - 96, H - 96);
    ctx.fillStyle = "#8a8276";
    ctx.font = "500 36px sans-serif";
    ctx.fillText(PRODUCT, 96, 140);
    ctx.fillStyle = "#6b4f3a";
    ctx.fillRect(96, 168, 72, 6);
    let y = 250;
    ctx.fillStyle = "#2a2722";
    if (opts.kind === "daily") {
      ctx.font = "600 32px sans-serif";
      ctx.fillStyle = "#6b4f3a";
      ctx.fillText("今日难事", 96, y);
      y += 70;
      ctx.fillStyle = "#2a2722";
      ctx.font = "600 64px serif";
      wrapText(ctx, opts.title || "", W - 192).slice(0, 3).forEach((ln) => {
        ctx.fillText(ln, 96, y);
        y += 84;
      });
      y += 20;
      ctx.font = "400 40px sans-serif";
      ctx.fillStyle = "#5a544a";
      const body =
        opts.includeText && opts.line
          ? "「" + String(opts.line).replace(/^「|」$/g, "") + "」"
          : "我在「写清楚」里练习把难事说清楚。";
      wrapText(ctx, body, W - 192).slice(0, 6).forEach((ln) => {
        ctx.fillText(ln, 96, y);
        y += 58;
      });
    } else {
      ctx.font = "600 72px serif";
      wrapText(ctx, "我把难事写清楚了", W - 192).forEach((ln) => {
        ctx.fillText(ln, 96, y);
        y += 96;
      });
      y += 24;
      ctx.font = "400 38px sans-serif";
      ctx.fillStyle = "#5a544a";
      const body =
        opts.includeText && opts.line
          ? "「" + String(opts.line).replace(/^「|」$/g, "") + "」"
          : "先随便写，再整理成一段说得出口的话。";
      wrapText(ctx, body, W - 192).slice(0, 7).forEach((ln) => {
        ctx.fillText(ln, 96, y);
        y += 56;
      });
    }
    ctx.fillStyle = "#8a8276";
    ctx.font = "400 30px sans-serif";
    ctx.fillText(SITE_URL, 96, H - 120);
    ctx.font = "400 26px sans-serif";
    ctx.fillText("内容默认只留在浏览器 · 写作助手", 96, H - 72);
  }

  function openShareSheet() {
    const sheet = $("#share-sheet");
    sheet.classList.remove("hidden");
    sheet.hidden = false;
    $("#share-sheet-note").textContent =
      state.mode === "daily"
        ? "今日难事练习卡。默认不含长文。"
        : "默认隐私品牌卡，不会带上正文。";
    $("#share-include-text").checked = false;
    refreshShareCanvas();
  }

  function closeShareSheet() {
    const sheet = $("#share-sheet");
    sheet.classList.add("hidden");
    sheet.hidden = true;
  }

  function refreshShareCanvas() {
    const include = $("#share-include-text").checked;
    const line = polishedOneLiner();
    if (state.mode === "daily" && state.daily) {
      drawShareCard({ kind: "daily", title: state.daily.title, line, includeText: include });
    } else {
      drawShareCard({ kind: "private", line, includeText: include });
    }
  }

  function downloadShare() {
    const canvas = $("#share-canvas");
    const a = document.createElement("a");
    const stamp = state.daily && state.mode === "daily" ? state.daily.dateKey : "private";
    a.download = "写清楚-" + stamp + ".png";
    a.href = canvas.toDataURL("image/png");
    a.click();
    $("#copy-feedback").textContent = "分享卡已下载。";
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-action], [data-type], [data-tone], [data-example]");
    if (!t) return;

    if (t.hasAttribute("data-example")) {
      applyExample(t.getAttribute("data-example"));
      return;
    }

    if (t.hasAttribute("data-type")) {
      const type = t.getAttribute("data-type");
      const was = t.getAttribute("aria-pressed") === "true";
      $$(".chip").forEach((c) => c.setAttribute("aria-pressed", "false"));
      if (!was) {
        t.setAttribute("aria-pressed", "true");
        state.type = type;
      } else state.type = null;
      return;
    }

    if (t.hasAttribute("data-tone")) {
      state.tone = t.getAttribute("data-tone");
      if (state.result) {
        const draft = state.result.drafts[state.tone];
        $("#out-draft").value = draft;
        $("#out-draft-preview").textContent = draft;
        $$(".tone-btn").forEach((btn) => {
          const on = btn.getAttribute("data-tone") === state.tone;
          btn.classList.toggle("is-active", on);
          btn.setAttribute("aria-pressed", on ? "true" : "false");
        });
        $("#copy-feedback").textContent = "";
      }
      return;
    }

    const action = t.getAttribute("data-action");
    if (!action) return;

    if (action === "from-paste") {
      fromPaste();
      return;
    }
    if (action === "preview-daily") {
      previewDaily();
      return;
    }
    if (action === "start-private") {
      enterWriteBlank();
      return;
    }
    if (action === "make-mine") {
      makeMine();
      return;
    }
    if (action === "back-landing") {
      showView("view-landing");
      return;
    }
    if (action === "back-write") {
      showView("view-write");
      return;
    }
    if (action === "back-result") {
      showView("view-result");
      return;
    }
    if (action === "restart") {
      resetFormFields();
      if ($("#input-paste")) $("#input-paste").value = "";
      updatePasteButton();
      renderLanding();
      showView("view-landing");
      return;
    }
    if (action === "clarify") {
      collectForm();
      state.remixSeed = 0;
      state.source = "edited";
      goResultFromState();
      return;
    }
    if (action === "open-guide") {
      const gaps = needsGuide(state);
      if (!gaps.length) return;
      renderGuide(gaps);
      showView("view-guide");
      return;
    }
    if (action === "skip-guide") {
      showView("view-result");
      return;
    }
    if (action === "from-guide") {
      readGuideAnswers();
      state.remixSeed = 0;
      goResultFromState();
      return;
    }
    if (action === "copy-draft") {
      copyText($("#out-draft").value, "已复制，可以粘贴到微信发出去。");
      return;
    }
    if (action === "copy-all") {
      copyText(fullExportText(), "全部整理已复制。");
      return;
    }
    if (action === "remix") {
      state.remixSeed = (state.remixSeed || 0) + 1;
      state.result = composeResult(state);
      const draft = state.result.drafts[state.tone];
      $("#out-draft").value = draft;
      $("#out-draft-preview").textContent = draft;
      $("#copy-feedback").textContent = "已换一种说法（仍只用你写过的话）。";
      return;
    }
    if (action === "open-share") {
      openShareSheet();
      return;
    }
    if (action === "close-share") {
      closeShareSheet();
      return;
    }
    if (action === "download-share") {
      downloadShare();
      return;
    }
  });

  $("#input-mess").addEventListener("input", updateWriteButton);
  $("#input-paste").addEventListener("input", updatePasteButton);
  $("#share-include-text").addEventListener("change", refreshShareCanvas);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("#share-sheet").hidden) closeShareSheet();
  });

  renderLanding();
  showView("view-landing");
  updateWriteButton();
  updatePasteButton();
})();

/**
 * 写清楚 v2 — client-side only.
 * Assembles clarity and drafts strictly from the user's own words.
 * Never invents facts, promises, legal claims, or events.
 * Daily challenge + share card are local; nothing is uploaded.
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

  const state = {
    mode: "private", // private | daily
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

  function joinChinese(parts) {
    return parts
      .filter(Boolean)
      .map((p) => {
        const t = trim(p);
        if (!t) return "";
        return /[。！？…]$/.test(t) ? t : t + "。";
      })
      .join("");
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
    else bits.push("你还没有写下具体内容。");
    return bits.join("");
  }

  function buildWant(data) {
    if (hasText(data.want)) {
      return trim(data.want).replace(/[。！？]?$/, "") + "。";
    }
    if (data.type === "request") return "你希望对方给予帮助或配合（具体内容以你正文为准）。";
    if (data.type === "decline") return "你希望对方理解你的界限，这次不必勉强。";
    if (data.type === "apology") return "你希望对方了解情况，并接受你的歉意。";
    if (data.type === "negotiate") return "你希望双方就问题达成可执行的安排。";
    if (data.type === "explain") return "你希望对方理解你的处境或决定。";
    if (hasText(data.mess)) return "以你正文里表达的诉求为准；若还不明确，可返回补充「你希望对方明白或做到什么」。";
    return "尚未写明。可返回补充你希望对方明白或做到的事。";
  }

  function buildOther(data) {
    if (!hasText(data.worry)) return null;
    return "根据你提到的担心：" + trim(data.worry).replace(/[。！？]?$/, "") + "。对方或许也会在意相关影响，说明时可以主动提到你已考虑到这一点。";
  }

  function buildCare(data) {
    const tips = [];
    if (hasText(data.worry)) {
      tips.push("你已经意识到可能的风险，发送前可再读一遍，确认没有过度承诺或指责。");
    }
    if (data.type === "decline") {
      tips.push("拒绝时把「这次不行」说清楚即可，不必过度解释或自我贬低。");
    }
    if (data.type === "apology") {
      tips.push("道歉聚焦你能确认的事实与补救，避免替对方下结论。");
    }
    if (data.type === "negotiate" || data.type === "request") {
      tips.push("请求尽量具体（时间、范围），并留下对方可以说「不」的空间。");
    }
    if (data.type === "explain" && /家人|父母|爸|妈/.test(data.to + data.mess)) {
      tips.push("跟亲近的人说明决定时，先讲事实与感受，再谈结论，给对方一点消化的时间。");
    }
    if (!tips.length) return null;
    return tips.slice(0, 2).join("");
  }

  function buildDraft(data, tone, remixSeed) {
    const lines = [];
    const addr = addressLine(data.to, tone);
    if (addr) lines.push(addr);

    const open = softOpen(data.type, tone, data.to);
    if (open) lines.push(open);

    let body = trim(data.mess);
    if (body) {
      body = softenBody(body, tone);
      // Optional remix: reorder user's own sentence chunks only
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
          // deterministic rotate by remixSeed — still user's words
          const n = remixSeed % a.length;
          body = a.slice(n).concat(a.slice(0, n)).join("");
        }
      }
      if (!/[。！？]$/.test(body)) body += "。";
      lines.push(body);
    }

    if (hasText(data.want)) {
      const want = trim(data.want).replace(/[。！？]?$/, "");
      const third = /^(对方|他们|她们|他|她|父母|爸妈)/.test(want);
      if (third) {
        if (tone === "direct") lines.push("我希望：" + want + "。");
        else if (tone === "gentle") lines.push("如果可以，我希望：" + want + "。");
        else if (tone === "measured") lines.push("我的期望是：" + want + "。");
        else lines.push("我真正希望的是：" + want + "。");
      } else if (tone === "direct") {
        lines.push("我的请求是：" + want + "。");
      } else if (tone === "gentle") {
        lines.push("如果可以，我希望：" + want + "。");
      } else if (tone === "measured") {
        lines.push("我想请你考虑的是：" + want + "。");
      } else {
        lines.push("我想请你理解的是：" + want + "。");
      }
    }

    if (hasText(data.worry) && tone !== "direct") {
      lines.push("我也担心" + trim(data.worry).replace(/^担心/, "").replace(/[。！？]?$/, "") + "，所以想提前说明。");
    } else if (hasText(data.worry) && tone === "direct") {
      lines.push("另外补充一点：我担心" + trim(data.worry).replace(/^担心/, "").replace(/[。！？]?$/, "") + "。");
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
    steps.push("通读一遍草稿，删掉任何你不确定、或对方无法核实的句子。");
    if (hasText(data.to)) {
      steps.push("选一个对方较容易接收的渠道与时机发送（例如工作日白天、而非深夜）。");
    } else {
      steps.push("确认接收对象与发送渠道，再发出去。");
    }
    if (data.type === "request" || data.type === "negotiate") {
      steps.push("发送后给对方一点回复时间；若约定了期限，可在日历里标一下跟进。");
    } else if (data.type === "decline") {
      steps.push("发出后不必反复解释；若对方追问，可简短重申边界即可。");
    } else if (data.type === "apology") {
      steps.push("若你提到了补救行动，按你写下的内容执行，比再发一长段更有用。");
    } else {
      steps.push("发出后，把对方的回应也记下来，方便下次把话说得更准。");
    }
    return steps.slice(0, 3);
  }

  function needsGuide(data) {
    const gaps = [];
    if (!hasText(data.mess) || trim(data.mess).length < 12) {
      gaps.push({
        id: "more_context",
        prompt: "这件事里，最关键的事实是什么？（时间、地点、已经发生的事）",
        placeholder: "只写你确定的事实即可",
      });
    }
    if (!hasText(data.want)) {
      gaps.push({
        id: "want",
        prompt: "你希望对方明白或做到什么？",
        placeholder: "一句话就够",
      });
    }
    if (!hasText(data.to)) {
      gaps.push({
        id: "to",
        prompt: "这话主要是写给谁的？",
        placeholder: "比如：主管、父母、房东",
      });
    }
    return gaps.slice(0, 3);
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
    };
  }

  function polishedOneLiner() {
    const draft = ($("#out-draft") && $("#out-draft").value) || "";
    const parts = draft
      .split(/\n+/)
      .map(trim)
      .filter(Boolean)
      .filter((p) => !/^(爸、妈|合租|同事|朋友|房东|主管|导师|辅导员)/.test(p) || p.length > 18);
    // Prefer a middle body line over greeting/closing glue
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

  function renderResult() {
    const r = state.result;
    if (!r) return;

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

    $("#out-draft").value = r.drafts[state.tone] || r.drafts.balanced;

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

    const shareLead = $("#share-lead");
    if (state.mode === "daily") {
      shareLead.textContent = "今日难事可做成练习卡；默认不带私人长文，你可选择是否放上一句整理后的话。";
    } else {
      shareLead.textContent = "默认是隐私安全的品牌卡，不会带上你的私人文字。";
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
    const ok = trim($("#input-mess").value).length >= 4;
    $("#btn-clarify").disabled = !ok;
    const len = trim($("#input-mess").value).length;
    const hint = $("#mess-hint");
    if (!hint) return;
    if (len === 0) hint.textContent = "写满几句就够用了";
    else if (len < 20) hint.textContent = "再多写一点事实，整理会更稳";
    else hint.textContent = "不错，可以点整理了";
  }

  function fullExportText() {
    const r = state.result;
    if (!r) return "";
    const draft = $("#out-draft").value;
    const parts = [
      "【这件事的核心】",
      r.core,
      "",
      "【你真正想要的】",
      r.want,
    ];
    if (r.other) parts.push("", "【对方可能在意的】", r.other);
    if (r.care) parts.push("", "【需要注意的分寸】", r.care);
    parts.push("", "【草稿】", draft, "", "【接下来可以做的】");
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
      feedback.textContent = okMsg || "已复制。";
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
    $("#input-mess").value = "";
    $("#input-to").value = "";
    $("#input-want").value = "";
    $("#input-worry").value = "";
    const opt = $(".optional-block");
    if (opt) opt.open = false;
    $$(".chip").forEach((c) => c.setAttribute("aria-pressed", "false"));
    updateWriteButton();
  }

  function applyDailySeed(daily) {
    if (!daily) return;
    state.type = daily.type || null;
    state.to = (daily.seed && daily.seed.to) || "";
    state.want = (daily.seed && daily.seed.want) || "";
    state.worry = (daily.seed && daily.seed.worry) || "";
    // Leave mess empty so user writes today's version; scene is guidance only
    state.mess = "";
    $("#input-mess").value = "";
    $("#input-to").value = state.to;
    $("#input-want").value = state.want;
    $("#input-worry").value = state.worry;
    const opt = $(".optional-block");
    if (opt && (state.to || state.want || state.worry)) opt.open = true;
    $$(".chip").forEach((chip) => {
      const on = chip.getAttribute("data-type") === state.type;
      chip.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $("#input-mess").placeholder =
      "根据今日情境，用你自己的话写一版。例如：" + (daily.hint || "先写下关键事实和你的请求。");
    updateWriteButton();
  }

  function enterWrite(mode) {
    resetFormFields();
    state.mode = mode;
    const banner = $("#daily-banner");
    if (mode === "daily" && state.daily) {
      $("#write-mode-hint").textContent = "今日";
      $("#write-title").textContent = "用你自己的话，写今天这一版。";
      $("#write-sub").textContent = "情境只是练习背景；草稿只重组你输入的内容。";
      banner.classList.remove("hidden");
      banner.hidden = false;
      $("#write-daily-title").textContent = state.daily.title;
      applyDailySeed(state.daily);
    } else {
      state.mode = "private";
      $("#write-mode-hint").textContent = "私人";
      $("#write-title").textContent = "先随便写，不用组织语言。";
      $("#write-sub").textContent = "想到什么写什么就好。后面只重组你自己的话。";
      banner.classList.add("hidden");
      banner.hidden = true;
      $("#input-mess").placeholder = "比如：这周实在来不及交，想跟主管说能不能延几天……";
    }
    showView("view-write");
    setTimeout(() => $("#input-mess").focus(), 50);
  }

  function goResult() {
    state.result = composeResult(state);
    renderResult();
    showView("view-result");
  }

  function renderLanding() {
    const api = window.XieQingChuChallenges;
    if (!api) return;
    const daily = api.getDaily(new Date());
    state.daily = daily;
    $("#landing-date").textContent = api.formatDate(new Date());
    $("#daily-title").textContent = daily.title;
    $("#daily-scene").textContent = daily.scene;
    $("#daily-hint").textContent = "写清提示：" + daily.hint;
  }

  /* —— Share card (Canvas) —— */

  function wrapText(ctx, text, maxWidth) {
    const chars = String(text || "").split("");
    const lines = [];
    let line = "";
    for (let i = 0; i < chars.length; i++) {
      const test = line + chars[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = chars[i];
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function drawShareCard(opts) {
    const canvas = $("#share-canvas");
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;

    // Paper background
    ctx.fillStyle = "#f7f1e6";
    ctx.fillRect(0, 0, W, H);

    // Subtle top wash
    const grad = ctx.createLinearGradient(0, 0, 0, 420);
    grad.addColorStop(0, "rgba(107, 79, 58, 0.08)");
    grad.addColorStop(1, "rgba(247, 241, 230, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 420);

    // Frame
    ctx.strokeStyle = "rgba(42, 39, 34, 0.12)";
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    // Brand
    ctx.fillStyle = "#8a8276";
    ctx.font = "500 36px sans-serif";
    ctx.fillText(PRODUCT, 96, 140);

    // Accent rule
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
      const titleLines = wrapText(ctx, opts.title || "", W - 192);
      titleLines.slice(0, 3).forEach((ln) => {
        ctx.fillText(ln, 96, y);
        y += 84;
      });
      y += 20;
      if (opts.includeText && opts.line) {
        ctx.font = "400 40px sans-serif";
        ctx.fillStyle = "#5a544a";
        const bodyLines = wrapText(ctx, "「" + opts.line.replace(/^「|」$/g, "") + "」", W - 192);
        bodyLines.slice(0, 6).forEach((ln) => {
          ctx.fillText(ln, 96, y);
          y += 58;
        });
      } else {
        ctx.font = "400 38px sans-serif";
        ctx.fillStyle = "#5a544a";
        wrapText(ctx, "我在「写清楚」里练习把难事说清楚。", W - 192).forEach((ln) => {
          ctx.fillText(ln, 96, y);
          y += 56;
        });
      }
    } else {
      // Private brand card
      ctx.font = "600 72px serif";
      const headline = opts.includeText && opts.line ? null : "我把难事写清楚了";
      if (headline) {
        wrapText(ctx, headline, W - 192).forEach((ln) => {
          ctx.fillText(ln, 96, y);
          y += 96;
        });
        y += 24;
        ctx.font = "400 38px sans-serif";
        ctx.fillStyle = "#5a544a";
        wrapText(ctx, "先随便写，再整理成一段说得出口的话。", W - 192).forEach((ln) => {
          ctx.fillText(ln, 96, y);
          y += 56;
        });
      } else {
        ctx.font = "600 56px serif";
        wrapText(ctx, "我把难事写清楚了", W - 192).forEach((ln) => {
          ctx.fillText(ln, 96, y);
          y += 78;
        });
        y += 28;
        ctx.font = "400 40px sans-serif";
        ctx.fillStyle = "#5a544a";
        const bodyLines = wrapText(ctx, "「" + String(opts.line || "").replace(/^「|」$/g, "") + "」", W - 192);
        bodyLines.slice(0, 7).forEach((ln) => {
          ctx.fillText(ln, 96, y);
          y += 58;
        });
      }
    }

    // Footer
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

    const isDaily = state.mode === "daily";
    const toggle = $("#share-include-text");
    const note = $("#share-sheet-note");
    const label = $("#share-toggle-label");

    if (isDaily) {
      note.textContent = "今日难事练习卡。默认不含你的长文；勾选后可放上一句整理后的话。";
      label.textContent = "把这段话放上卡片";
      toggle.checked = false;
    } else {
      note.textContent = "私人事项默认生成隐私安全的品牌卡，不会带上你的正文。";
      label.textContent = "把这段话放上卡片";
      toggle.checked = false;
    }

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
      drawShareCard({
        kind: "daily",
        title: state.daily.title,
        line: line,
        includeText: include,
      });
    } else {
      drawShareCard({
        kind: "private",
        line: line,
        includeText: include,
      });
    }
  }

  function downloadShare() {
    const canvas = $("#share-canvas");
    const a = document.createElement("a");
    const stamp = state.daily && state.mode === "daily" ? state.daily.dateKey : "private";
    a.download = "写清楚-" + stamp + ".png";
    a.href = canvas.toDataURL("image/png");
    a.click();
    const feedback = $("#copy-feedback");
    if (feedback) feedback.textContent = "分享卡已下载。";
  }

  // Events
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-action], [data-type], [data-tone]");
    if (!t) return;

    if (t.hasAttribute("data-type")) {
      const type = t.getAttribute("data-type");
      const was = t.getAttribute("aria-pressed") === "true";
      $$(".chip").forEach((c) => c.setAttribute("aria-pressed", "false"));
      if (!was) {
        t.setAttribute("aria-pressed", "true");
        state.type = type;
      } else {
        state.type = null;
      }
      return;
    }

    if (t.hasAttribute("data-tone")) {
      state.tone = t.getAttribute("data-tone");
      if (state.result) {
        $("#out-draft").value = state.result.drafts[state.tone];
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

    if (action === "start-daily") {
      enterWrite("daily");
      return;
    }

    if (action === "start-private") {
      enterWrite("private");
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

    if (action === "restart") {
      resetFormFields();
      showView("view-landing");
      return;
    }

    if (action === "clarify") {
      collectForm();
      state.remixSeed = 0;
      const gaps = needsGuide(state);
      if (gaps.length === 0) {
        goResult();
      } else if (hasText(state.mess) && hasText(state.want) && trim(state.mess).length >= 20) {
        goResult();
      } else {
        renderGuide(gaps);
        showView("view-guide");
      }
      return;
    }

    if (action === "skip-guide") {
      goResult();
      return;
    }

    if (action === "from-guide") {
      readGuideAnswers();
      goResult();
      return;
    }

    if (action === "copy-draft") {
      copyText($("#out-draft").value, "草稿已复制，可以粘贴发出去。");
      return;
    }

    if (action === "copy-all") {
      copyText(fullExportText(), "全部整理已复制。");
      return;
    }

    if (action === "remix") {
      collectForm();
      state.remixSeed = (state.remixSeed || 0) + 1;
      state.result = composeResult(state);
      $("#out-draft").value = state.result.drafts[state.tone];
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
  $("#share-include-text").addEventListener("change", refreshShareCanvas);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("#share-sheet").hidden) {
      closeShareSheet();
    }
  });

  // Init
  renderLanding();
  showView("view-landing");
  updateWriteButton();
})();

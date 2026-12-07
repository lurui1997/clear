/**
 * 写清楚 — client-side only.
 * Assembles clarity and drafts strictly from the user's own words.
 * Never invents facts, promises, legal claims, or events.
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

  const EXAMPLES = {
    delay: {
      type: "request",
      mess: "这周实在来不及把报告交上去。家里临时有事耽误了两天，进度拖了。想跟主管说能不能延到下周三，我这几天会加班把剩下的部分补完，不会再往后推。",
      to: "直属主管",
      want: "同意把报告延期到下周三提交",
      worry: "对方觉得我不靠谱，或者影响团队进度",
    },
    decline: {
      type: "decline",
      mess: "同事又让我帮忙周末改他那份材料。我最近自己的事已经排满了，连续加班好几天，身体也有点撑不住。这次真的没法再接。不想伤和气，但也不想再硬撑着答应。",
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
      mess: "卫生间的水龙头漏水已经一周了，地上经常积水，担心会渗到楼下。我上周微信里提过一次，还没修好。想再正式说一下，请尽快安排修理，也确认一下要不要先拍照留证。",
      to: "房东",
      want: "尽快安排修好漏水的水龙头",
      worry: "拖太久把楼下也弄湿，责任说不清",
    },
  };

  const state = {
    type: null,
    mess: "",
    to: "",
    want: "",
    worry: "",
    guide: {},
    tone: "balanced",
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

  function pickSentences(text, max) {
    const parts = trim(text)
      .split(/[。！？\n]+/)
      .map(trim)
      .filter((p) => p.length >= 4);
    return parts.slice(0, max);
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
    if (/爸|妈|父母|家里人/.test(who)) {
      return tone === "direct" ? "爸、妈：" : "爸、妈，我想跟你们说一件事。";
    }
    if (/房东|商家|客服/.test(who)) {
      return tone === "gentle" ? who + "您好，" : who + "，您好。";
    }
    if (/同事|朋友|室友/.test(who)) {
      return tone === "gentle" ? who + "，跟你说一声：" : who + "，";
    }
    return tone === "gentle" ? who + "，" : who + "：";
  }

  function closingLine(type, tone) {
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

  /** Template phrases that only glue; never add new facts. */
  function softOpen(type, tone, to) {
    if (tone === "direct") return "";
    const plural = /爸|妈|父母|家里人/.test(trim(to || ""));
    const you = plural ? "你们" : "你";
    if (type === "apology") return "我想就这件事向" + you + "说明并道歉。";
    if (type === "decline") return "有件事想跟" + you + "直说一下。";
    if (type === "request") return "有件事想请" + you + "帮忙看一下。";
    if (type === "negotiate") return "有个问题想跟" + you + "确认并协商一下。";
    if (type === "explain") return "想跟" + you + "把这件事说清楚。";
    return "想跟" + you + "说明一件事。";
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
    // Infer lightly from type label only as framing, not new facts
    if (data.type === "request") return "你希望对方给予帮助或配合（具体内容以你正文为准）。";
    if (data.type === "decline") return "你希望对方理解你的界限，这次不必勉强。";
    if (data.type === "apology") return "你希望对方了解情况，并接受你的歉意。";
    if (data.type === "negotiate") return "你希望双方就问题达成可执行的安排。";
    if (data.type === "explain") return "你希望对方理解你的处境或决定。";
    if (hasText(data.mess)) return "以你正文里表达的诉求为准；若还不明确，可返回补充「你希望对方明白或做到什么」。";
    return "尚未写明。可返回补充你希望对方明白或做到的事。";
  }

  function buildOther(data) {
    // Only if grounded in user's worry or explicit mess cues — do not invent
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

  function buildDraft(data, tone) {
    const lines = [];
    const addr = addressLine(data.to, tone);
    if (addr) lines.push(addr);

    const open = softOpen(data.type, tone, data.to);
    if (open) lines.push(open);

    // Body: prefer user's mess, lightly punctuated — do not rewrite meaning
    let body = trim(data.mess);
    if (body) {
      if (tone === "gentle") {
        // Soften only connective edges; keep their words
        body = body
          .replace(/实在没办法/g, "这次确实有些困难")
          .replace(/必须/g, "希望能")
          .replace(/立刻|马上/g, "尽快");
      } else if (tone === "direct") {
        body = body
          .replace(/有点不太方便/g, "不方便")
          .replace(/能不能麻烦/g, "请")
          .replace(/希望您理解/g, "请您理解");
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
        else lines.push("我真正希望的是：" + want + "。");
      } else if (tone === "direct") {
        lines.push("我的请求是：" + want + "。");
      } else if (tone === "gentle") {
        lines.push("如果可以，我希望：" + want + "。");
      } else {
        lines.push("我想请你理解的是：" + want + "。");
      }
    }

    // Only mention worry if user wrote it — framed as consideration, not invention
    if (hasText(data.worry) && tone !== "direct") {
      lines.push("我也担心" + trim(data.worry).replace(/^担心/, "").replace(/[。！？]?$/, "") + "，所以想提前说明。");
    } else if (hasText(data.worry) && tone === "direct") {
      lines.push("另外补充一点：我担心" + trim(data.worry).replace(/^担心/, "").replace(/[。！？]?$/, "") + "。");
    }

    // Guide answers, if any — append as user's own supplements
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
    // Max 2–3
    return gaps.slice(0, 3);
  }

  function collectForm() {
    state.mess = $("#input-mess").value;
    state.to = $("#input-to").value;
    state.want = $("#input-want").value;
    state.worry = $("#input-worry").value;
  }

  function applyExample(key) {
    const ex = EXAMPLES[key];
    if (!ex) return;
    state.type = ex.type;
    state.mess = ex.mess;
    state.to = ex.to;
    state.want = ex.want;
    state.worry = ex.worry;
    state.guide = {};
    state.tone = "balanced";

    $("#input-mess").value = ex.mess;
    $("#input-to").value = ex.to;
    $("#input-want").value = ex.want;
    $("#input-worry").value = ex.worry;
    const opt = $(".optional-block");
    if (opt) opt.open = true;

    $$(".chip").forEach((chip) => {
      const on = chip.getAttribute("data-type") === ex.type;
      chip.setAttribute("aria-pressed", on ? "true" : "false");
    });

    updateWriteButton();
    // Skip guide for examples — go straight to a complete result
    state.result = composeResult(state);
    renderResult();
    showView("view-result");
  }

  function composeResult(data) {
    return {
      core: buildCore(data),
      want: buildWant(data),
      other: buildOther(data),
      care: buildCare(data),
      drafts: {
        balanced: buildDraft(data, "balanced"),
        gentle: buildDraft(data, "gentle"),
        direct: buildDraft(data, "direct"),
      },
      next: buildNextSteps(data),
    };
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
    // Mirror into form fields for consistency if user goes back
    if (hasText(state.to)) $("#input-to").value = state.to;
    if (hasText(state.want)) $("#input-want").value = state.want;
  }

  function updateWriteButton() {
    const ok = trim($("#input-mess").value).length >= 4;
    $("#btn-clarify").disabled = !ok;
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
    if (r.other) {
      parts.push("", "【对方可能在意的】", r.other);
    }
    if (r.care) {
      parts.push("", "【需要注意的分寸】", r.care);
    }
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

  function resetAll() {
    state.type = null;
    state.mess = "";
    state.to = "";
    state.want = "";
    state.worry = "";
    state.guide = {};
    state.tone = "balanced";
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

  function goResult() {
    state.result = composeResult(state);
    renderResult();
    showView("view-result");
  }

  // Events
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-action], [data-example], [data-type], [data-tone]");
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

    if (action === "start") {
      resetAll();
      showView("view-write");
      setTimeout(() => $("#input-mess").focus(), 50);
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
      resetAll();
      showView("view-landing");
      return;
    }

    if (action === "clarify") {
      collectForm();
      const gaps = needsGuide(state);
      // If example-complete or enough info, skip guide
      if (gaps.length === 0) {
        goResult();
      } else if (hasText(state.mess) && hasText(state.want) && trim(state.mess).length >= 20) {
        // Enough to produce a useful draft; optional gaps only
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
  });

  $("#input-mess").addEventListener("input", updateWriteButton);

  // Init
  showView("view-landing");
  updateWriteButton();
})();

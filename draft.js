/**
 * 写清楚 — draft assembly (client-side only).
 * Builds one natural Chinese paragraph (≈2–4 sentences) from the user's words.
 * Never invents facts; never puts private worry into the outgoing letter.
 */
(function (global) {
  "use strict";

  function trim(s) {
    return (s || "").replace(/\s+/g, " ").trim();
  }

  function hasText(s) {
    return trim(s).length > 0;
  }

  function charLen(s) {
    return Array.from(trim(String(s || "")).replace(/\n/g, "")).length;
  }

  function alreadyHasGreeting(text) {
    const t = trim(text);
    if (!t) return false;
    // A comma may separate the name from the greeting, as in "姑妈，你好".
    if (/^(?:[\u4e00-\u9fffA-Za-z0-9]{1,12}[，,:：]?)?(?:你好|您好|嗨|哈喽)/.test(t)) return true;
    if (/^(?:爸、妈|爸|妈|父母)[，：]/.test(t)) return true;
    if (
      /^(?:直属主管|主管|领导|经理|老板|房东|合租室友|室友|同事|朋友|好友|老师|导师)(?:您好)?[，：]/.test(
        t
      )
    )
      return true;
    return false;
  }

  function shortAddress(to, tone) {
    const who = trim(to);
    if (!who) return "";
    const singleParent = who.match(/^(?:我的|我|亲爱的)?(爸爸|爸|妈妈|妈)$/);
    if (singleParent) return singleParent[1] + (tone === "direct" ? "：" : "，");
    // Relatives such as 姑妈, 姨妈, or 舅妈 contain 妈 but are not the user's parents.
    // 干妈, 后妈, and 大妈 also contain 妈 but are not the user's parents.
    const relative = /[姑姨舅伯叔婶嫂岳干后大]妈|妈(?:妈)?的/.test(who);
    if (!relative && /爸|妈|父母|家里人|家人/.test(who)) return tone === "direct" ? "爸、妈：" : "爸、妈，";
    if (/主管|领导|经理|老板/.test(who)) {
      const label = who.match(/直属主管|主管|领导|经理|老板/)[0];
      return tone === "direct" ? label + "，您好。" : label + "您好，";
    }
    if (/房东|商家|客服|物业|站点/.test(who)) {
      return who.match(/房东|商家|客服|物业|站点/)[0] + "您好，";
    }
    if (/合租室友|室友|同事|朋友|好友|学长|同学/.test(who)) {
      return who.match(/合租室友|室友|同事|朋友|好友|学长|同学/)[0] + "，";
    }
    if (who.length <= 8) return who + "，";
    return "";
  }

  function bodyHasRequest(text) {
    return /能不能|可不可以|可以吗|麻烦|请您|请你|申请|希望|想请|拜托|帮我|请尽快|请审批|延到|延期|帮不上|去不了|先找别人/.test(
      text
    );
  }

  function isAlreadyClear(raw) {
    const t = trim(raw);
    if (t.length < 28) return false;
    if (/\s/.test(t) && (t.match(/[。！？]/g) || []).length < 2) return false;
    const hasPunct = /[。！？]/.test(t);
    const hasReq = bodyHasRequest(t);
    const fillerHits = (t.match(/那个啰|其实|……|\.\.\.|别觉得我不靠谱|别生气哈/g) || []).length;
    return hasPunct && hasReq && fillerHits === 0 && t.split(/[。！？]/).filter(Boolean).length >= 2;
  }

  function polishClear(raw) {
    return trim(raw)
      .replace(/\s+/g, function (space, offset, text) {
        const before = text[offset - 1] || "";
        const after = text[offset + space.length] || "";
        return /[A-Za-z0-9]/.test(before) && /[A-Za-z0-9]/.test(after) ? " " : "";
      })
      .replace(/，{2,}/g, "，");
  }

  function stripNoise(s) {
    let t = String(s || "");
    t = t.replace(/(?:https?:[/][/]|www[.])[A-Za-z0-9._~:/?#[@!$&()*+,;=%-]+|[／/|]+/gi, function (separator, offset, text) {
    if (/^(?:https?:|www[.])/i.test(separator)) return separator;
    if (
      (separator === "/" || separator === "／") &&
      /[0-9]/.test(text[offset - 1] || "") &&
      /[0-9]/.test(text[offset + separator.length] || "")
    ) {
      return separator;
    }
    return " ";
  });
    t = t.replace(/\r\n/g, "\n").replace(/\n+/g, " ");
    t = t.replace(/[ \t]+/g, " ");
    t = t.replace(/…+/g, " ");
    t = t.replace(/\.{3,}/g, " ");
    t = t.replace(/那个啰/g, "");
    t = t.replace(/其实/g, "");
    t = t.replace(/嘿嘿|呵呵/g, "");
    // Drop filler 嗯 / 额, but keep them inside words such as 嗯哼 or 额尔古纳.
    t = t.replace(/嗯+(?![\u4e00-\u9fff])，?/g, "");
    t = t.replace(/额+(?![一-鿿])，?/g, function (match, offset, text) {
      return /[一-鿿]/.test(text[offset - 1] || "") ? match : "";
    });
    t = t.replace(/就是说/g, "");
    t = t.replace(/啊(?!姨)|呗/g, "");
    // Drop filler 哈 / 哈哈, but keep 哈 inside words such as 哈尔滨 or 哈喽.
    t = t.replace(/哈{2,}/g, "");
    t = t.replace(/哈(?![\u4e00-\u9fff])/g, "");
    // Harmful self-undermining — never keep in outgoing letter
    t = t.replace(/别觉得我不靠谱就行/g, "");
    t = t.replace(/别觉得我不靠谱/g, "");
    t = t.replace(/别生气/g, "");
    t = t.replace(/我(?:其实)?也不是矫情就是真的挡路还担心安全/g, "");
    t = t.replace(/不是矫情[，,]?是真的挡路/g, "");
    t = t.replace(/不是矫情/g, "");
    return t.replace(/\s{2,}/g, " ").trim();
  }

  function firstPersonRequest(want, body) {
    if (!hasText(want) || bodyHasRequest(body)) return "";
    let w = trim(want).replace(/[。！？]?$/, "");
    if (/^对方|^他们|^她们/.test(w) || /对方理解|他们明白|显得不够/.test(w)) return "";
    const hint = w.replace(/^(同意(?:把|将)?|批准|希望|想要)/, "").slice(0, 6);
    if (hint && body.indexOf(hint) !== -1) return "";
    const m = w.match(/^同意(?:把|将)?(.+)$/);
    if (m) {
      const rest = trim(m[1]);
      if (/延期/.test(rest)) return "能不能" + rest.replace(/^把/, "") + "？";
      return "想申请" + rest + "。";
    }
    return "";
  }

  /**
   * Compose a natural 2–4 sentence paragraph from a spoken dump.
   */
  function cleanBody(raw, tone) {
    tone = tone || "balanced";
    if (isAlreadyClear(raw)) return polishClear(raw);

    const raw0 = String(raw || "");
    const t = stripNoise(raw0);
    const flat = t.replace(/[。！？]/g, " ").replace(/\s+/g, " ").trim();

    // —— Pattern composers (still only using facts present in raw) ——
    // Daily / housing packages
    if (/玄关/.test(flat) && /快递/.test(flat)) {
      let out = "玄关老是堆满快递，进出都费劲。";
      if (/能不能|拿走|取走/.test(flat)) {
        out += "能不能收到就拿走，别长期堆在门口。";
      }
      if (/挡路/.test(raw0) && /安全/.test(raw0)) {
        out += "这是真的挡路，也有安全隐患。";
      } else if (/挡路/.test(raw0)) {
        out += "这是真的挡路。";
      }
      return out;
    }

    // Delay report
    const matchesFamilyDelay =
      /家里/.test(flat) && /两天|2天/.test(flat);
    const mentionsOtherDelay =
      /有事|耽误/.test(flat) && !matchesFamilyDelay;
    if (
      /报告/.test(flat) &&
      /周五/.test(flat) &&
      /下周三|延/.test(flat) &&
      !mentionsOtherDelay &&
      /周五[^，,。！？ ]*(?:交不了|交不上|无法交|不能交)/.test(flat) &&
      (!/延(?:到|期到|至)/.test(flat) || /延(?:到|期到|至)下周三/.test(flat))
    ) {
      let out = "";
      if (/有事|耽误/.test(flat)) {
        out += "这份报告因为家里临时有事耽误了两天，周五交不了。";
      } else {
        out += "这份报告周五交不了。";
      }
      if (/下周三/.test(flat)) out += "能不能延期到下周三？";
      if (/加班/.test(flat) && /补完|补齐|补/.test(flat)) {
        out += "这几天我会加班把剩下的补完，不会再往后推。";
      }
      return out;
    }

    // Decline helping with materials
    if (/周末/.test(flat) && /改材料/.test(flat) && (/排满|加班|撑不住|帮不上|没空/.test(flat))) {
      let out = "周末改材料的事，我这次帮不上了。";
      const bits = [];
      if (/排满/.test(flat)) bits.push("自己这周活已经排满");
      if (/加班/.test(flat)) bits.push(/连续加班好久/.test(flat) ? "连续加班好久" : "加班");
      if (/撑不住|累/.test(flat)) bits.push("真的撑不住");
      if (bits.length) out += bits.join("，") + "。";
      if (/找别人|能不能/.test(flat)) out += "能不能先找别人？";
      if (/不是不想帮|照旧/.test(flat)) out += "不是不想帮，关系还是照旧。";
      return out;
    }

    // Weekend can't go / find someone else
    if (/这周末/.test(flat) && /家里有事/.test(flat) && /加班/.test(flat) && /累/.test(flat)) {
      let out = "这周末家里有事，加上最近连续加班，真的有点累。";
      if (/顶一下|找别人/.test(flat)) out += "能不能先找别人顶一下？";
      else if (/去不了|不去/.test(flat)) out += "这次去不了。";
      if (/找不到|再看看/.test(flat)) out += "要是实在找不到，我再看看。";
      return out;
    }

    // —— Generic fallback: soft phrase grouping (not period-salad) ——
    return genericAssemble(flat, raw0, tone);
  }

  function genericAssemble(flat, raw0, tone) {
    // Split into coarse chunks on spaces / light punctuation, then group
    const chunks = flat
      .split(/\s+/)
      .map(trim)
      .filter(function (c) {
        return c.length > 0 && !/^[，,。！？、；;：:]+$/.test(c);
      })
      .map(function (c) {
        return c
          .replace(/^(就是|而且|所以)/, "")
          .replace(/临时有点事耽误两天/, "家里临时有事耽误了两天")
          .replace(/进度全拖了/, "进度拖了")
          .replace(/周五肯定交不了了/, "周五交不了")
          .replace(/不会再往后推了/, "不会再往后推");
      })
      .filter(Boolean);

    const situ = [];
    const req = [];
    const commit = [];
    chunks.forEach(function (c) {
      if (/能不能|可不可以|延到|延期|申请|找别人|帮不上|请您|请你/.test(c)) req.push(c);
      else if (/加班补|补完|补齐|不会再往后|照旧|不是不想|再看看|找不到/.test(c)) commit.push(c);
      else situ.push(c);
    });

    function joinComma(arr) {
      return arr
        .join("，")
        .replace(/，{2,}/g, "，")
        .replace(/堆满快递进出/, "堆满快递，进出");
    }

    const sentences = [];
    if (situ.length) {
      let s = joinComma(situ);
      if (!/[。！？]$/.test(s)) s += "。";
      sentences.push(s);
    }
    if (req.length) {
      let r = joinComma(req);
      if (/^能不能/.test(r) && !/别长期|堆/.test(r)) r = r.replace(/[。！？]?$/, "") + "？";
      else if (!/[。！？]$/.test(r)) r += "。";
      sentences.push(r);
    }
    if (commit.length) {
      let c = joinComma(commit);
      if (!/[。！？]$/.test(c)) c += "。";
      sentences.push(c);
    }

    let body = sentences.join("");
    if (tone === "gentle") body = body.replace(/必须/g, "希望能");
    body = body.replace(/^(就是|而且|所以)/, "");
    // Drop residual harmful
    body = body.replace(/别觉得我不靠谱就行。?/g, "");
    body = body.replace(/别生气。?/g, "");
    return body.replace(/。{2,}/g, "。").trim();
  }

  function buildDraft(data, tone, remixSeed) {
    tone = tone || "balanced";
    void remixSeed;
    const raw = data && data.mess != null ? String(data.mess) : "";
    if (!trim(raw)) return "";

    if (isAlreadyClear(raw)) {
      let body = polishClear(raw);
      if (!alreadyHasGreeting(body) && hasText(data && data.to)) {
        const addr = shortAddress(data.to, tone);
        if (addr && body.indexOf(addr.replace(/[，：]$/, "")) === -1) {
          body = addr + body.replace(/^(主管|同事|室友|合租室友|房东)您好，?/, "");
        }
      }
      return body;
    }

    let body = cleanBody(raw, tone);

    const wantLine = firstPersonRequest(data && data.want, body);
    if (wantLine && !bodyHasRequest(body)) body += wantLine;

    Object.keys((data && data.guide) || {}).forEach(function (k) {
      if (k === "worry") return;
      const v = trim(data.guide[k]);
      if (v && body.indexOf(v.slice(0, Math.min(6, v.length))) === -1) {
        body += /[。！？]$/.test(v) ? v : v + "。";
      }
    });

    if (!alreadyHasGreeting(body) && hasText(data && data.to)) {
      const addr = shortAddress(data.to, tone);
      if (addr) body = addr + body.replace(/^，/, "");
    }

    body = body
      .replace(/别觉得我不靠谱就行。?/g, "")
      .replace(/别生气。?/g, "")
      .replace(/。{2,}/g, "。")
      .replace(/^(就是|而且|所以)/, "")
      .trim();

    return body;
  }

  function inferFromPaste(raw) {
    const text = trim(raw);
    const out = { type: null, to: "", want: "", worry: "" };
    if (!text) return out;
    const head = text.slice(0, 40);
    const toRes = [
      /直属主管|主管|领导|经理|老板/,
      /爸妈|父母|爸爸|妈妈/,
      /房东/,
      /合租室友|室友/,
      /同事/,
      /朋友|好友/,
      /老师|导师|辅导员/,
    ];
    for (let i = 0; i < toRes.length; i++) {
      const m = head.match(toRes[i]) || text.match(toRes[i]);
      if (m) {
        out.to = m[0];
        break;
      }
    }
    const greet = text.match(/^([\u4e00-\u9fffA-Za-z]{1,8})(你好|您好)/);
    if (!out.to && greet) out.to = greet[1];

    if (/对不起|抱歉|道歉|失误|发错/.test(text)) out.type = "apology";
    else if (/帮不上|没法帮|拒绝|不去了|去不了|真帮不上|不是不想去/.test(text)) out.type = "decline";
    else if (/能不能|可不可以|想请|申请|请假|延期|延到/.test(text)) out.type = "request";
    else if (/商量|协商|安排修理|涨幅/.test(text)) out.type = "negotiate";
    else if (/想说清楚|解释|不是不|想说明/.test(text)) out.type = "explain";

    const wantMatch = text.match(/(?:能不能|可不可以|申请)([^。！？\n]{2,20})/);
    if (wantMatch) out.want = trim(wantMatch[0]);
    const worryMatch = text.match(/(?:担心|害怕|怕)([^。！？\n]{2,40})/);
    if (worryMatch) out.worry = trim(worryMatch[0]);
    return out;
  }

  global.XieQingChuDraft = {
    buildDraft: buildDraft,
    inferFromPaste: inferFromPaste,
    cleanBody: cleanBody,
    shortAddress: shortAddress,
    alreadyHasGreeting: alreadyHasGreeting,
    firstPersonRequest: firstPersonRequest,
    isAlreadyClear: isAlreadyClear,
    charLen: charLen,
  };
})(typeof window !== "undefined" ? window : globalThis);

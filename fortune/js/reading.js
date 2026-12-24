/*
 * あまねの占い処 — タロット本格鑑定の組立エンジン（純粋関数のみ）
 * データ: data/reading.js（window.FortuneData.reading）
 * 部品: dot制作・はる監査合格済み全6バッチ＋意味核44 v1.1
 *
 * 組立構造（確定仕様）:
 *   総合の結論 → 過去 → 現在 → 未来（冒頭に接続プレフィックス） → 次の一歩1件
 *   - 過去に助言は出さない（次の一歩は最後に1件だけ）。
 *   - Q13（投資・副業）だけ位置文を専用ガード文に差し替える。
 *   - 傾向判定（reading-design-reply 3-1）: 点数合算しない。
 *     優先順位は「未来の傾向 ＞ テーマに関連する注意 ＞ 現在の傾向」。
 *     実装: 現在の主タグが制約系（注意・停滞）ならそれを総合傾向として優先し、
 *     未来の良い札で現在の注意を消さない。それ以外は未来の主タグを総合傾向とする
 *     （未来が注意・停滞の場合も未来がそのまま総合傾向になる）。
 *   - オーバーレイ（質問別変換）は位置文に重ねる。位置文との近義反復が強い場合は
 *     補助タグの候補 → 中立候補 → 省略 の順で落とす（バッチ監査の運用ルール）。
 * 入力値はメモリ内でのみ扱い、外部送信・保存・ログ出力は一切しない。
 * ブラウザでは window.FortuneReading、Nodeでは module.exports（テスト用）。
 */
(function (global) {
  "use strict";

  var POSITIONS = ["past", "present", "future"];
  var POSITION_LABELS = { past: "過去", present: "現在", future: "未来" };
  var CONSTRAINT_DIRECTIONS = ["注意", "停滞"];
  /* 位置文とオーバーレイの文字バイグラム Jaccard がこれを超えたら近義反復とみなす */
  var OVERLAP_THRESHOLD = 0.30;

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function coreOf(data, cardId, reversed) {
    var card = data.cores[pad2(cardId)];
    if (!card) return null;
    return reversed ? card.reversed : card.upright;
  }

  function cardName(data, cardId) {
    var card = data.cores[pad2(cardId)];
    return card ? card.name : "";
  }

  function fragmentKey(cardId, reversed, position) {
    return pad2(cardId) + "." + (reversed ? "reversed" : "upright") + "." + position;
  }

  function bigrams(text) {
    var set = {};
    var t = String(text || "").replace(/\s+/g, "");
    for (var i = 0; i < t.length - 1; i++) set[t.substr(i, 2)] = true;
    return set;
  }

  function jaccard(a, b) {
    var sa = bigrams(a), sb = bigrams(b);
    var inter = 0, union = 0, k;
    for (k in sa) { union++; if (sb[k]) inter++; }
    for (k in sb) { if (!sa[k]) union++; }
    return union === 0 ? 0 : inter / union;
  }

  /*
   * オーバーレイ選択: 質問×位置×方向（その位置の札の主タグ）で候補を引き、
   * 位置文との重なりが強い場合は補助タグ候補→中立候補→省略へ落とす。
   * 戻り値: { text: string|null, source: "primary"|"secondary"|"neutral"|"none", overlap: number }
   */
  function pickOverlay(data, questionId, position, fragmentText, core) {
    var byPos = (data.questionOverlays[questionId] || {})[position] || {};
    var primary = byPos[core.direction_primary];
    if (primary && jaccard(fragmentText, primary) <= OVERLAP_THRESHOLD) {
      return { text: primary, source: "primary", overlap: jaccard(fragmentText, primary) };
    }
    var secondary = byPos[core.direction_secondary];
    if (secondary && secondary !== primary && jaccard(fragmentText, secondary) <= OVERLAP_THRESHOLD) {
      return { text: secondary, source: "secondary", overlap: jaccard(fragmentText, secondary) };
    }
    var neutral = (data.neutralOverlays[questionId] || {})[position];
    if (neutral && jaccard(fragmentText, neutral) <= OVERLAP_THRESHOLD) {
      return { text: neutral, source: "neutral", overlap: jaccard(fragmentText, neutral) };
    }
    return { text: null, source: "none", overlap: primary ? jaccard(fragmentText, primary) : 0 };
  }

  /* 総合傾向の判定（点数合算なし。相反する兆しは消さない） */
  function overallDirection(presentCore, futureCore) {
    if (CONSTRAINT_DIRECTIONS.indexOf(presentCore.direction_primary) !== -1) {
      return presentCore.direction_primary;
    }
    return futureCore.direction_primary;
  }

  /*
   * 鑑定の組み立て
   * picks: [{cardId: 0-21, reversed: bool} x3]（過去・現在・未来の順）
   * 戻り値: {
   *   questionId, question, theme, overallDirection, presentActionHint,
   *   sections: [{label, text}], disclaimer, meta: {overlays: [...], connectionKey}
   * }
   */
  function assemble(data, questionId, picks) {
    var q = data.questions[questionId];
    if (!q) throw new Error("unknown question: " + questionId);
    if (!picks || picks.length !== 3) throw new Error("picks must be exactly 3 cards");

    var isQ13 = questionId === "13";
    var fragments = isQ13 ? data.q13PositionGuards : data.positionFragments;

    var cores = picks.map(function (p) { return coreOf(data, p.cardId, p.reversed); });
    cores.forEach(function (c, i) {
      if (!c) throw new Error("missing core for pick " + i);
    });

    var overall = overallDirection(cores[1], cores[2]);
    var component = (data.questionComponents[questionId] || {})[overall];
    if (!component) throw new Error("missing component Q" + questionId + "/" + overall);

    /* 接続プレフィックス（現在×未来の主タグ） */
    var connKey = cores[1].direction_primary + "_" + cores[2].direction_primary;
    var conn = data.connections[connKey];
    if (!conn) throw new Error("missing connection: " + connKey);

    var sections = [];
    var overlayMeta = [];

    sections.push({ label: "総合の結論", text: component.conclusion });

    POSITIONS.forEach(function (position, i) {
      var p = picks[i];
      var key = fragmentKey(p.cardId, p.reversed, position);
      var frag = fragments[key];
      if (!frag) throw new Error("missing fragment: " + key + (isQ13 ? " (q13 guard)" : ""));
      var ov = pickOverlay(data, questionId, position, frag.text, cores[i]);
      overlayMeta.push({ position: position, source: ov.source, overlap: ov.overlap });
      var body = frag.text;
      if (position === "future") body = conn.prefix + body;
      if (ov.text) body += ov.text;
      sections.push({
        label: POSITION_LABELS[position] + "｜" + cardName(data, p.cardId) + "・" + (p.reversed ? "逆位置" : "正位置"),
        text: body,
        cardId: p.cardId,
        reversed: !!p.reversed,
        position: position
      });
    });

    /* 次の一歩は1件だけ（過去・現在・未来の段落には助言を混ぜない） */
    sections.push({ label: "次の一歩", text: component.action });

    return {
      questionId: questionId,
      question: q.text,
      theme: q.theme,
      overallDirection: overall,
      presentActionHint: cores[1].current_action_hint || null,
      sections: sections,
      disclaimer: isQ13 ? data.disclaimers.q13 : data.disclaimers.default,
      meta: { overlays: overlayMeta, connectionKey: connKey, connectionLabel: conn.internal_label }
    };
  }

  var api = {
    version: "1.0.0",
    assemble: assemble,
    overallDirection: overallDirection,
    pickOverlay: pickOverlay,
    jaccard: jaccard,
    OVERLAP_THRESHOLD: OVERLAP_THRESHOLD
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.FortuneReading = api;
})(typeof window !== "undefined" ? window : globalThis);

/*
 * あまねの占い処 MVP — 画面制御
 * 入力値はこのスクリプトのメモリ内（state）だけで保持する。
 * 保存・外部送信・URLへの反映・ログ出力は行わない。再読み込みで消える。
 */
(function () {
  "use strict";
  var E = window.FortuneEngine;

  var state = {
    data: null,          // 読み込んだ文案JSON一式
    birth: null,         // {y, m, d}
    resultA: null,       // 総合鑑定の計算結果
    deck: null,          // タロット山札（開始時に順序・正逆を固定）
    picks: [],           // 選んだ山札位置（順序保持）
    tarotDone: false,
    theme: "仕事",
    questionId: "01"     // 本格鑑定の質問（テーマ×質問の選択式）
  };

  var NOTICE = "占いは伝統的な解釈による読み物です。医療・投資・就職など大切な判断は、占いだけで決めず専門家にも相談してください。";

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---------- 文案データ（<script>で読み込んだJSデータを使う） ----------
   * 以前はXHRでJSONを読んでいたが、file:// ではXHRがブロックされ無反応になった。
   * 実行時は data/*.js が window.FortuneData へ入れたデータを同期的に使う。
   * data/*.json は版管理用に残すが、実行時には読まない。
   * 読み込み・初期化に失敗したら、無反応で終わらず画面にエラーを出す。 */
  function showDataError(message) {
    var box = $("data-error");
    if (!box) return;
    if (message) box.textContent = message;
    box.hidden = false;
  }

  var DATA_KEYS = ["numerology", "kyusei", "tarot", "seimei", "integration", "reading"];
  (function initData() {
    if (!E) {
      showDataError("計算エンジン（js/engine.js）の読み込みに失敗しました。ファイルが揃っているか確認して、ページを開き直してください。");
      return;
    }
    if (!window.FortuneReading) {
      showDataError("鑑定の組立エンジン（js/reading.js）の読み込みに失敗しました。ファイルが揃っているか確認して、ページを開き直してください。");
      return;
    }
    var D = window.FortuneData;
    var missing = [];
    if (!D) {
      missing = DATA_KEYS.slice();
    } else {
      DATA_KEYS.forEach(function (k) { if (!D[k]) missing.push(k); });
    }
    if (missing.length) {
      showDataError("文案データ（data/" + missing.join(".js、data/") + ".js）の読み込みに失敗しました。ファイルが揃っているか確認して、ページを開き直してください。");
      return;
    }
    state.data = {
      numerology: D.numerology,
      kyusei: D.kyusei,
      tarot: D.tarot,
      seimei: D.seimei,
      integration: D.integration,
      reading: D.reading
    };
    initQuestionSelect();
    window.__fortuneAppReady = true;
  })();

  /* ---------- テーマ→質問の選択肢（本格鑑定） ---------- */
  function initQuestionSelect() {
    var themeSel = $("tarot-theme");
    if (!themeSel) return;
    populateQuestions(themeSel.value);
    themeSel.addEventListener("change", function () {
      populateQuestions(themeSel.value);
    });
  }

  function populateQuestions(theme) {
    var sel = $("tarot-question");
    if (!sel || !state.data) return;
    sel.textContent = "";
    var themes = state.data.reading.themes;
    var ids = [];
    themes.forEach(function (t) { if (t.label === theme) ids = t.questionIds; });
    ids.forEach(function (qid) {
      var opt = document.createElement("option");
      opt.value = qid;
      opt.textContent = state.data.reading.questions[qid].text;
      sel.appendChild(opt);
    });
  }

  /* ---------- A. 人生総合鑑定ライト ---------- */
  $("form-a").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var errBox = $("form-a-error");
    errBox.hidden = true;

    if (!state.data) {
      errBox.textContent = "文案データを読み込めませんでした。上のエラーを確認して、ページを開き直してください。";
      errBox.hidden = false;
      showDataError();
      return;
    }

    var y = parseInt($("birth-year").value, 10);
    var m = parseInt($("birth-month").value, 10);
    var d = parseInt($("birth-day").value, 10);

    if (!E.isValidDate(y, m, d)) {
      errBox.textContent = "生年月日を確認してください。実在する日付で、年は1900〜2100の範囲で入れてください（例：2月30日は存在しません）。";
      errBox.hidden = false;
      return;
    }

    var strokesRaw = $("seimei-total").value;
    var strokes = strokesRaw === "" ? null : parseInt(strokesRaw, 10);
    if (strokes !== null && (!Number.isInteger(strokes) || strokes < 1 || strokes > 81)) {
      errBox.textContent = "総格の画数は1〜81の整数で入れてください。分からなければ空欄のままで大丈夫です。";
      errBox.hidden = false;
      return;
    }

    state.birth = { y: y, m: m, d: d };
    state.resultA = {
      life: E.lifePath(y, m, d),
      star: E.honmeisei(y, m, d),
      strokes: strokes
    };
    renderA();
    updateIntegrationButton();
  });

  function renderA() {
    var box = $("result-a");
    box.textContent = "";
    var num = state.data.numerology;
    var ky = state.data.kyusei;
    var life = state.resultA.life;
    var star = state.resultA.star;
    var lifeText = num.lifePath[String(life.value)];
    var starText = ky.stars[String(star.value)];

    box.appendChild(el("h3", null, "あまねの鑑定"));

    /* ライフパス */
    box.appendChild(el("h4", null, "長期のテーマ ― 数秘術・ライフパス"));
    var lp = el("p");
    lp.appendChild(document.createTextNode("ライフパスは "));
    lp.appendChild(el("span", "big-number", String(life.value)));
    lp.appendChild(document.createTextNode("「" + lifeText.title + "」（" + lifeText.theme + "）じゃ。"));
    box.appendChild(lp);
    box.appendChild(el("p", null, lifeText.text));
    box.appendChild(el("p", null, "気をつけたい癖：" + lifeText.caution));

    /* 本命星 */
    box.appendChild(el("h4", null, "生まれの気質 ― 九星気学・本命星"));
    var sp = el("p");
    sp.appendChild(document.createTextNode("本命星は "));
    sp.appendChild(el("span", "big-number", starText.name));
    sp.appendChild(document.createTextNode("（" + starText.element + "の気／" + starText.keyword + "）じゃ。"));
    box.appendChild(sp);
    box.appendChild(el("p", null, starText.text));
    if (star.kyuseiYear !== state.birth.y) {
      box.appendChild(el("p", "hint", "※生まれが立春（目安として2月4日）の前だったため、九星の年は前年として数えています。"));
    }
    box.appendChild(el("p", "hint", "※九星の年の区切りは立春を目安とした簡易方式です。実際の節入り時刻とは異なる場合があります。月命星はここでは扱いません。"));

    /* 人生の流れ（一般文案のみ・断定しない） */
    box.appendChild(el("h4", null, "人生の流れ"));
    box.appendChild(el("p", null,
      "過ぎた年月については、出来事を決めつけることはせぬ。ただ、ライフパス" + life.value + "と" + starText.name +
      "の組み合わせは「" + lifeText.theme + "」歩みの中で力を育てる流れと読める。転機らしい時期があったなら、それは次の巡りの仕込みだったのかもしれぬな。"));

    /* 期間：現在＋次の2年 */
    box.appendChild(el("h4", null, "これからの3つの年 ― パーソナルイヤー"));
    var thisYear = new Date().getFullYear();
    for (var i = 0; i < 3; i++) {
      var year = thisYear + i;
      var py = E.personalYear(state.birth.m, state.birth.d, year);
      var pyText = num.personalYear[String(py.value)];
      var sec = el("div", "period");
      sec.appendChild(el("h4", null, year + "年 ― パーソナルイヤー" + py.value + "「" + pyText.theme + "」"));
      sec.appendChild(el("p", null, pyText.summary));
      var dl = el("dl");
      var cats = [["仕事", "work"], ["恋愛・人間関係", "love"], ["金運", "money"], ["健康・生活", "health"]];
      cats.forEach(function (c) {
        dl.appendChild(el("dt", null, c[0]));
        dl.appendChild(el("dd", null, pyText.categories[c[1]]));
      });
      sec.appendChild(dl);
      box.appendChild(sec);
    }

    /* 姓名判断（任意） */
    box.appendChild(el("h4", null, "姓名判断（総格）"));
    if (state.resultA.strokes === null) {
      box.appendChild(el("p", "hint", "画数が未入力のため、姓名判断は省略しました。"));
    } else {
      var cat = findSeimeiCategory(state.resultA.strokes);
      if (cat) {
        box.appendChild(el("p", null, "総格" + state.resultA.strokes + "画は「" + cat.label + "」に寄ります。"));
        box.appendChild(el("p", null, cat.text));
      } else {
        box.appendChild(el("p", "hint", "この画数の分類はこの表にありませんでした。推測で埋めることはしません。"));
      }
      box.appendChild(el("p", "hint", "※画数の数え方・吉凶の配分は流派により異なります。これは目安です。"));
    }

    var note = el("p", "result-notice", NOTICE);
    box.appendChild(note);
    box.hidden = false;
  }

  function findSeimeiCategory(n) {
    var cats = state.data.seimei.categories;
    for (var key in cats) {
      if (cats[key].numbers.indexOf(n) !== -1) return cats[key];
    }
    return null;
  }

  /* ---------- B. タロット ---------- */
  $("tarot-start").addEventListener("click", function () {
    if (!state.data) {
      $("tarot-status").textContent = "文案データを読み込めませんでした。上のエラーを確認して、ページを開き直してください。";
      showDataError();
      return;
    }
    state.theme = $("tarot-theme").value;
    state.questionId = $("tarot-question").value || "01";
    var qText = state.data.reading.questions[state.questionId].text;
    /* この時点で山札の並びと正逆をすべて固定する。以後、振り直さない */
    var seed = (Math.random() * 0xffffffff) >>> 0;
    state.deck = E.createDeck(state.data.tarot.cards.length, E.mulberry32(seed));
    state.picks = [];
    state.tarotDone = false;
    $("result-b").hidden = true;
    renderDeck();
    $("tarot-status").textContent = "テーマ「" + state.theme + "」／質問「" + qText + "」。伏せ札が22枚並びました。心を落ち着けて、3枚選んでください（1枚目＝過去、2枚目＝現在、3枚目＝未来）。";
  });

  function renderDeck() {
    var grid = $("tarot-grid");
    grid.textContent = "";
    state.deck.forEach(function (entry, idx) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "card-back";
      b.setAttribute("aria-label", "伏せ札 " + (idx + 1) + "枚目");
      b.addEventListener("click", function () { pickCard(idx, b); });
      grid.appendChild(b);
    });
  }

  function pickCard(idx, btn) {
    if (state.tarotDone) return;
    if (state.picks.indexOf(idx) !== -1) return; /* 重複禁止 */
    state.picks.push(idx);
    btn.disabled = true;
    btn.classList.add("picked");
    var remain = 3 - state.picks.length;
    if (remain > 0) {
      $("tarot-status").textContent = "あと" + remain + "枚選んでください。";
      return;
    }
    state.tarotDone = true;
    $("tarot-status").textContent = "3枚そろいました。鑑定結果は下をご覧ください。";
    /* 残りの伏せ札はもう選べない */
    var backs = $("tarot-grid").querySelectorAll(".card-back");
    backs.forEach(function (b) { b.disabled = true; });
    renderTarotResult();
    updateIntegrationButton();
  }

  /* カード絵（確定済みの分だけ。太陽は旗修正版＝金の太陽文様。
   * 絵は結果表示のときに選ばれた分だけ読み込む。全22枚の先読みはしない。
   * 絵が無いカード・読み込み失敗時は従来の文字カードにフォールバックする） */
  var CARD_IMAGES = {
    0: "cards/fool.webp",            /* 0 愚者 */
    1: "cards/magician.webp",        /* I 魔術師 */
    2: "cards/high-priestess.webp",  /* II 女教皇 */
    3: "cards/empress.webp",         /* III 女帝 */
    4: "cards/emperor.webp",         /* IV 皇帝 */
    5: "cards/hierophant.webp",      /* V 教皇 */
    6: "cards/lovers.webp",          /* VI 恋人 */
    7: "cards/chariot.webp",         /* VII 戦車 */
    8: "cards/strength.webp",        /* VIII 力 */
    9: "cards/hermit.webp",          /* IX 隠者 */
    10: "cards/wheel.webp",          /* X 運命の輪 */
    11: "cards/justice.webp",        /* XI 正義 */
    12: "cards/hanged-man.webp",     /* XII 吊るされた男 */
    13: "cards/death.webp",          /* XIII 死神 */
    14: "cards/temperance.webp",     /* XIV 節制 */
    15: "cards/devil.webp",          /* XV 悪魔 */
    16: "cards/tower.webp",          /* XVI 塔（修正版：破片無地、検収合格） */
    17: "cards/star.webp",           /* XVII 星 */
    18: "cards/moon.webp",           /* XVIII 月 */
    19: "cards/sun.webp",            /* XIX 太陽（旗修正版） */
    20: "cards/judgement.webp",      /* XX 審判 */
    21: "cards/world.webp"           /* XXI 世界 */
  };

  function buildTextFace(faceBox, card) {
    faceBox.classList.remove("has-image");
    faceBox.textContent = "";
    faceBox.appendChild(el("span", "numeral", card.numeral));
    faceBox.appendChild(el("span", "symbol", card.symbol));
    faceBox.appendChild(el("span", "card-name", card.name));
  }

  function renderTarotResult() {
    var box = $("result-b");
    box.textContent = "";
    var qHead = state.data.reading.questions[state.questionId];
    box.appendChild(el("h3", null, "タロットの結果（テーマ：" + state.theme + "）"));
    box.appendChild(el("p", null, "質問：" + (qHead ? qHead.text : "")));
    var grid = el("div", "tarot-result-grid");
    var positions = state.data.tarot.positions;
    state.picks.forEach(function (deckIdx, i) {
      var entry = state.deck[deckIdx];
      var card = state.data.tarot.cards[entry.cardId];
      var face = entry.reversed ? card.reversed : card.upright;
      var wrap = el("div", "tarot-card");
      var faceBox = el("div", "card-face" + (entry.reversed ? " reversed-face" : ""));
      var imgSrc = CARD_IMAGES[card.id];
      if (imgSrc) {
        faceBox.classList.add("has-image");
        var img = document.createElement("img");
        img.className = "card-img";
        img.src = imgSrc;
        img.alt = card.numeral + " " + card.name + "のカード絵";
        img.decoding = "async";
        img.addEventListener("error", function () { buildTextFace(faceBox, card); });
        faceBox.appendChild(img);
        wrap.appendChild(faceBox);
        wrap.appendChild(el("p", "card-caption", card.numeral + " " + card.name));
      } else {
        buildTextFace(faceBox, card);
        wrap.appendChild(faceBox);
      }
      wrap.appendChild(el("p", "position", positions[i]));
      wrap.appendChild(el("p", "orientation", (entry.reversed ? "逆位置" : "正位置") + " ― " + face.keyword));
      wrap.appendChild(el("p", "card-text", face.text));
      grid.appendChild(wrap);
    });
    box.appendChild(grid);

    /* 本格鑑定（質問に寄せた組み立て鑑定）
     * 構造：総合の結論 → 過去 → 現在 → 未来（接続プレフィックス付き） → 次の一歩1件。
     * 旧「あまねからの助言」ブロックは、本格鑑定の「次の一歩」と助言が二重になるため置き換えた。 */
    var readingPicks = state.picks.map(function (deckIdx) {
      var entry = state.deck[deckIdx];
      return { cardId: entry.cardId, reversed: entry.reversed };
    });
    var reading = null;
    try {
      reading = window.FortuneReading.assemble(state.data.reading, state.questionId, readingPicks);
    } catch (err) {
      reading = null;
    }
    if (reading) {
      box.appendChild(el("h4", null, "あまねの本格鑑定"));
      reading.sections.forEach(function (sec) {
        box.appendChild(el("h4", null, sec.label));
        box.appendChild(el("p", sec.label === "次の一歩" ? "advice-text" : null, sec.text));
      });
      box.appendChild(el("p", "result-notice", reading.disclaimer));
    } else {
      box.appendChild(el("p", "error", "本格鑑定の組み立てに失敗しました。カードの結果は上に表示されています。"));
      box.appendChild(el("p", "result-notice", NOTICE));
    }
    box.hidden = false;
  }

  /* ---------- C. 統合表示 ---------- */
  function updateIntegrationButton() {
    $("integration-show").disabled = !(state.resultA && state.tarotDone);
  }

  $("integration-show").addEventListener("click", function () {
    if (!state.resultA || !state.tarotDone) return;
    var num = state.data.numerology;
    var ky = state.data.kyusei;
    var lifeText = num.lifePath[String(state.resultA.life.value)];
    var starText = ky.stars[String(state.resultA.star.value)];

    /* 現在（2枚目）のカードで型を選ぶ：逆位置なら分かれ目型、正位置なら調和型 */
    var presentEntry = state.deck[state.picks[1]];
    var presentCard = state.data.tarot.cards[presentEntry.cardId];
    var presentFace = presentEntry.reversed ? presentCard.reversed : presentCard.upright;
    var tpl = presentEntry.reversed ? state.data.integration.tension : state.data.integration.harmony;

    var bridge = tpl.bridge
      .replace("{lifeTheme}", lifeText.theme)
      .replace("{starKeyword}", starText.keyword)
      .replace("{presentKeyword}", presentFace.keyword);

    var box = $("result-c");
    box.textContent = "";
    box.appendChild(el("h3", null, "統合鑑定"));
    box.appendChild(el("p", null, "長期のテーマ（総合鑑定）：ライフパス" + state.resultA.life.value + "「" + lifeText.theme + "」／本命星・" + starText.name + "「" + starText.keyword + "」"));
    box.appendChild(el("p", null, "今の足元（タロット・現在）：" + presentCard.name + "（" + (presentEntry.reversed ? "逆位置" : "正位置") + "）「" + presentFace.keyword + "」"));
    box.appendChild(el("p", null, tpl.lead));
    box.appendChild(el("p", null, bridge));
    box.appendChild(el("p", null, tpl.closing));
    box.appendChild(el("p", "result-notice", NOTICE));
    box.hidden = false;
  });
})();

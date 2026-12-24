/*
 * あまね占い処 MVP — 計算エンジン（純粋関数のみ）
 * 案件ID: AMANE-FORTUNE-20261223 / engine v1.0.0
 * 入力値はメモリ内でのみ扱い、外部送信・保存・ログ出力は一切しない。
 * ブラウザでは window.FortuneEngine、Nodeでは module.exports として使う（テスト用）。
 */
(function (global) {
  "use strict";

  var MASTER_NUMBERS = [11, 22, 33];

  function digitSum(n) {
    var s = 0;
    var str = String(Math.abs(Math.floor(n)));
    for (var i = 0; i < str.length; i++) s += str.charCodeAt(i) - 48;
    return s;
  }

  /* 一桁化。keepMaster=true のとき 11/22/33 で止める */
  function reduceNumber(n, keepMaster) {
    var v = n;
    while (v > 9) {
      if (keepMaster && MASTER_NUMBERS.indexOf(v) !== -1) break;
      v = digitSum(v);
    }
    return v;
  }

  /* 実在する日付か（うるう年対応）。Date の自動繰り上げには頼らない */
  function isValidDate(y, m, d) {
    if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false;
    if (y < 1900 || y > 2100) return false;
    if (m < 1 || m > 12) return false;
    if (d < 1 || d > 31) return false;
    var leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    var daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return d <= daysInMonth[m - 1];
  }

  /* 数秘術：ライフパス数（全数字合計→一桁化、マスターナンバー保持） */
  function lifePath(y, m, d) {
    var total =
      digitSum(y) +
      digitSum(m) +
      digitSum(d);
    /* 仕様どおり「生年月日の全数字を合計」する（年は4桁まとめて桁和＝全数字合計と同値） */
    return { total: total, value: reduceNumber(total, true) };
  }

  /* 数秘術：パーソナルイヤー（誕生月＋誕生日＋対象年の数字合計→一桁化） */
  function personalYear(birthMonth, birthDay, targetYear) {
    var total = digitSum(birthMonth) + digitSum(birthDay) + digitSum(targetYear);
    return { total: total, value: reduceNumber(total, false) };
  }

  /*
   * 九星気学：本命星
   * 立春境界：2月4日を境界日とし、2/4未満（1月1日〜2月3日）は前年扱い。
   * 式：年の各桁合計を一桁化した値を S とし、(11 - S) を 1..9 に収める（標準式）。
   */
  function kyuseiYear(y, m, d) {
    if (m < 2 || (m === 2 && d < 4)) return y - 1;
    return y;
  }

  function honmeisei(y, m, d) {
    var ky = kyuseiYear(y, m, d);
    var s = reduceNumber(digitSum(ky), false);
    var v = 11 - s;
    while (v > 9) v -= 9;
    while (v < 1) v += 9;
    return { kyuseiYear: ky, digitRoot: s, value: v };
  }

  /* 決定的乱数（テスト再現用）mulberry32 */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /*
   * タロット山札の生成：呼ばれる時点（選択開始時）で
   * 「並び順」と「各カードの正逆」をすべて確定させる。
   * rng を差し替え可能にし、同じ seed では完全に同じ山札になる（再現テスト用）。
   */
  function createDeck(cardCount, rng) {
    var rand = rng || Math.random;
    var deck = [];
    var i;
    for (i = 0; i < cardCount; i++) deck.push({ cardId: i, reversed: false });
    /* Fisher-Yates */
    for (i = deck.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp;
    }
    /* 正逆もこの時点で固定する（結果を見てから振り直さない） */
    for (i = 0; i < deck.length; i++) deck[i].reversed = rand() < 0.5;
    return deck;
  }

  var api = {
    version: "1.0.0",
    digitSum: digitSum,
    reduceNumber: reduceNumber,
    isValidDate: isValidDate,
    lifePath: lifePath,
    personalYear: personalYear,
    kyuseiYear: kyuseiYear,
    honmeisei: honmeisei,
    mulberry32: mulberry32,
    createDeck: createDeck
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.FortuneEngine = api;
})(typeof window !== "undefined" ? window : globalThis);

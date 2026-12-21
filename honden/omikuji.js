/* 移植元：build-v3 site.js おみくじ部分のみ。旧時間帯判定は除外。本番版。 */
(function () {
  'use strict';
  /* ---------- おみくじ ---------- */
  var root = document.getElementById('omikuji-panel');
  if (!root) return;

  /* 文案15本：2026-12-18 CEO確定（omikuji-copy-draft-2026-12-15.md）。変更禁止 */
  var FORTUNES = [
    { tier: '大福', weight: 10, items: [
      { msg: '九尾の力が満ちる日。あまねがそっと背中を押すから、迷わず思い切って一歩踏み出して。', lucky: '金色の小物' },
      { msg: '長く願ったことに光が差す日。焦らず、でも止まらずに進めば、福は向こうからやって来る。', lucky: '温かいお茶' },
      { msg: '今日のあまねは本気モード。あなたの頑張り、ちゃんと見てるよ。大きな実りを期待して。', lucky: '朱い小物' }
    ]},
    { tier: '中福', weight: 25, items: [
      { msg: '小さな良いことが重なる日。見逃さずに一つずつ拾っていけば、夕方には立派な福になってるよ。', lucky: '新しいハンカチ' },
      { msg: '誰かの何気ない一言が、大きなヒントになる日。あまねみたいに狐耳を立てて、よく聞いてみて。', lucky: '耳を澄ます散歩' },
      { msg: '準備してきたことが動き出す日。仕上げは丁寧に、最後のひと手間を惜しまないで進めてね。', lucky: '磨いた靴' }
    ]},
    { tier: '福', weight: 30, items: [
      { msg: '穏やかに進む日。無理に流れを変えなくていいよ、今の歩幅がちょうどいい頃合いだと思う。', lucky: '深呼吸' },
      { msg: '身近な人に、福のお裾分けをしてみて。分けた分だけ戻ってくるのが、福の面白いところだよ。', lucky: '小さな手土産' },
      { msg: '足元を整える日。部屋も鞄も少し片づければ、頭の中まで澄んで、いい考えが浮かぶはず。', lucky: '片づけた机' }
    ]},
    { tier: '小福', weight: 20, items: [
      { msg: '今日は小さな福の日。美味しいものに出会えたら、それで十分あたりだと思って楽しんでね。', lucky: '好きなお菓子' },
      { msg: '急がば回れ、の日。近道を探すより、景色のいい道をゆっくり歩いて行くのがおすすめだよ。', lucky: '遠回りの散歩' },
      { msg: 'うっかりに注意の日。でも大丈夫、あまねの式神たちがそっとそばで見守ってくれてるよ。', lucky: '青い小物' }
    ]},
    { tier: '末福', weight: 15, items: [
      { msg: '今日は種まきの日。結果は少し先だけど、蒔いた分だけ必ず芽が出るから安心して進んでね。', lucky: '小さな種' },
      { msg: '休むことも仕事のうちだよ。今日は早めに切り上げて、明日の福を迎える支度をしておいて。', lucky: '早めの就寝' },
      { msg: '思い通りにいかない日もあるもの。そんな日は、あまねが代わりに福を探しておくからね。', lucky: '温かい飲み物' }
    ]}
  ];

  var KEY = 'ttworks-omikuji-v3';
  var btn = root.querySelector('.omikuji-btn');
  var tube = document.querySelector('.omikuji-stack');
  var result = root.querySelector('.omikuji-result');
  var fallback = root.querySelector('.omikuji-fallback');
  var note = root.querySelector('.omikuji-note');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }
  function save(rec) {
    try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch (e) { /* 保存できない環境では毎回引ける */ }
  }
  function pick() {
    var total = FORTUNES.reduce(function (s, f) { return s + f.weight; }, 0);
    var r = Math.random() * total, ti = 0;
    for (var i = 0; i < FORTUNES.length; i++) { r -= FORTUNES[i].weight; if (r <= 0) { ti = i; break; } }
    var ii = Math.floor(Math.random() * FORTUNES[ti].items.length);
    return { tierIdx: ti, itemIdx: ii };
  }
  function show(rec, already) {
    var f = FORTUNES[rec.tierIdx], item = f.items[rec.itemIdx];
    result.querySelector('.tier').textContent = '今日の運勢';
    result.querySelector('.word').textContent = f.tier;
    result.querySelector('.msg').textContent = item.msg;
    result.querySelector('.lucky').innerHTML = 'ラッキーなもの：<b></b>';
    result.querySelector('.lucky b').textContent = item.lucky;
    result.querySelector('.nine').classList.toggle('show', f.tier === '大福');
    result.classList.add('show');
    if (fallback) fallback.style.display = 'none';
    btn.disabled = true;
    btn.textContent = already ? '今日はもう引いたよ' : '今日は引いたよ';
    note.textContent = already
      ? '今日のおみくじは引いた分がそのまま出ているよ。明日また引きに来てね。'
      : 'おみくじは1日1回まで。明日また引きに来てね。';
  }

  btn.hidden = false; btn.disabled = false;
  if (fallback) fallback.style.display = 'none'; /* JSが動く環境では固定表示を隠す */
  var saved = load();
  if (saved && saved.date === todayStr()) show(saved, true);

  btn.addEventListener('click', function () {
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = '引いているところ…';
    if (!reduced && tube) tube.classList.add('shaking');
    setTimeout(function () {
      if (tube) tube.classList.remove('shaking');
      var rec = pick();
      rec.date = todayStr();
      save(rec);
      show(rec, false);
    }, reduced ? 60 : 950);
  });
})();

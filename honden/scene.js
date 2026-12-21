(() => {
  'use strict';
  const scene = document.getElementById('scene');
  const artboard = document.getElementById('artboard');
  const fallback = document.getElementById('fallback');
  const status = document.getElementById('status');
  const pause = document.getElementById('pause');
  const q = new URLSearchParams(location.search);
  const allowed = ['auto','day','night'];
  let choice = allowed.includes(q.get('mode')) ? q.get('mode') : 'auto';
  const reduce = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : {matches:false};
  const forcedLayer = q.get('layer') === '1';
  const forcedFallback = q.get('fallback') === '1';
  const state = q.get('state') || 'normal';
  let stopped = q.get('motion') === 'off' || state !== 'normal';
  const canRender = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('transform','scale(1)') && CSS.supports('opacity','0.5') && CSS.supports('animation-name','blink');
  let assetFailed = false;
  const position = .77;
  function layout() {
    const {width:w,height:h} = scene.getBoundingClientRect();
    const s = Math.max(w/1536,h/1024);
    const x = (w-1536*s)*position;
    const y = (h-1024*s)*.5;
    artboard.style.transform = 'translate('+x+'px,'+y+'px) scale('+s+')';
    scene.dataset.artScale = String(s);
    scene.dataset.cropLeft = String(-x/s);
    scene.dataset.cropTop = String(-y/s);
  }
  // Verification placeholder: 06:00–17:59 JST day, 18:00–05:59 JST night.
  // The official boundary hours have not been specified by the CEO.
  function timeMode() {
    const hour = Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tokyo',hour:'2-digit',hourCycle:'h23'}).format(new Date()));
    return (hour >= 6 && hour < 18) ? 'day' : 'night';
  }
  const stateLabel={normal:'',left:' · 尾 左端 −5°',right:' · 尾 右端 ＋5°',closed:' · 閉じ目','ear-left':' · 耳 左端 −4°','ear-right':' · 耳 右端 ＋4°'};
  function render() {
    const mode = choice==='auto' ? timeMode() : choice;
    scene.dataset.mode = mode;
    const useFallback = forcedFallback || assetFailed || !canRender || (!forcedLayer && reduce.matches);
    scene.dataset.view = useFallback ? 'fallback' : 'layers';
    scene.dataset.motion = (!useFallback && !stopped && !reduce.matches) ? 'on' : 'off';
    fallback.alt=(mode==='day'?'昼':'月夜')+'の本殿と御神木、天狐音、おみくじと二匹の式神';
    const src='./fallback/shrine-'+mode+'-static.webp';
    if(fallback.getAttribute('src')!==src) fallback.src=src;
    scene.style.setProperty('--tail-angle',state==='left'?'-5deg':state==='right'?'5deg':'0deg');
    scene.style.setProperty('--eyes-opacity',state==='closed'?'1':'0');
    // Audit endpoints are disabled when motion is reduced or the static fallback is shown.
    scene.style.setProperty('--ear-angle',(!useFallback && !reduce.matches) ? (state==='ear-left'?'-4deg':state==='ear-right'?'4deg':'0deg') : '0deg');
    document.querySelectorAll('[data-select-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.selectMode===choice)));
    pause.setAttribute('aria-pressed',String(stopped||useFallback));
    pause.textContent=stopped?'動作再開':'静止';
    status.textContent=(mode==='day'?'昼 00':'月夜 17')+(choice==='auto'?' · 実時刻（JST）':' · 任意切替')+(useFallback?' · 静止画':stateLabel[state]||'');
    if(q.get('ui')==='0') document.getElementById('verification-ui').hidden=true;
    layout();
  }
  document.querySelectorAll('#artboard img').forEach(img=>img.addEventListener('error',()=>{assetFailed=true;render();}));
  document.querySelectorAll('[data-select-mode]').forEach(b=>b.addEventListener('click',()=>{choice=b.dataset.selectMode; render();}));
  pause.addEventListener('click',()=>{stopped=!stopped;render();});
  addEventListener('resize',layout);
  if(window.ResizeObserver) new ResizeObserver(layout).observe(scene);
  if(reduce.addEventListener) reduce.addEventListener('change',render);
  setInterval(()=>{if(choice==='auto')render();},30000);
  render();
})();

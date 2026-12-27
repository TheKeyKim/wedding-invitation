/* 디데이 페이지(예식일 하루 전 · 당일 앞 페이지)(`_ddaypage.jspf`). 전 템플릿 공통. 오프닝 **앞에** 붙는 전체 화면 한 장이다(2026-10-31, 카드 팝업을 대신).
   · 오늘(서울)과 예식일을 견줘 0일=당일 · 1일=하루 전일 때만 뜬다. 그날은 들어올 때마다 뜬다(닫은 기록을 남기지 않는다).
   · 판정은 첫 화면 막(`_gate.jspf`)이 먼저 해 `window.liltDayKind` 로 알려 준다 — 막이 오프닝을 붙잡고 있다가 이 페이지의 [청첩장 보기] 에서 풀어 준다.
     막이 없는 지면에서는 여기서 같은 규칙으로 직접 판정하고 바로 띄운다.
   · 막이 걷히면(liltGate.soft) 바로 뜨고, 뜬 뒤 500ms 에 컨페티가 한 번 터진다(날짜 자리에서 위로 팡 → 천천히 떨어짐).
   · 당일에는 회신 자동 열기가 건너뛴다(window.liltDayPopupToday — invitation-rsvpfloat.js 가 읽는다).
   · 사진 올리기 버튼은 `_snapfloat.jspf` 의 시트(window.liltSnap)를 연다. 그 시트가 없으면 링크(업로드 화면)로 바로 간다.
   · iframe 안(편집 미리보기 · 샘플 카드)에서는 뜨지 않는다. localhost 에서는 ?_dayof=today|eve 로 억지로 띄워 볼 수 있다. */
(function () {
  'use strict';
  var root = document.querySelector('[data-ldo]');
  if (!root || root.__ldo) return;
  root.__ldo = true;
  if (window.frameElement) return;

  function seoulToday() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
    catch (e) { return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10); }
  }
  function dayNo(iso) { var p = String(iso).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000; }

  var wedding = root.getAttribute('data-ldo-date');
  if (!wedding) return;
  var kind;
  if (typeof window.liltDayKind === 'string') {
    kind = window.liltDayKind;                         // 막이 이미 판정했다
  } else {
    var diff = Math.round(dayNo(wedding) - dayNo(seoulToday()));
    kind = diff === 0 ? 'today' : diff === 1 ? 'eve' : '';
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      var f = location.search.indexOf('_dayof=today') >= 0 ? 'today' : location.search.indexOf('_dayof=eve') >= 0 ? 'eve' : '';
      if (f) kind = f;
    }
  }
  if (!kind) return;
  if (kind === 'today') window.liltDayPopupToday = true;          // 회신 자동 열기는 그날 쉰다

  var msg = root.querySelector('[data-ldo-msg]'), when = document.createElement('b');
  // 예식 시간이 지난 당일 — 기다리는 말 대신 감사의 말. 시각은 서버가 준 예식 시각(epoch ms)과 견준다.
  var at = +root.getAttribute('data-ldo-at') || 0, past = kind === 'today' && at && Date.now() >= at;
  /* 문장 하나가 한 줄 — 줄 안에서는 절대 꺾이지 않는다(꺾이면 「귀한 걸음 / 감사히…」처럼 어색하게 쪼개진다).
     대신 글자 크기가 화면 폭에 맞춰 줄어든다(css .ldo__l). */
  function line(parent) { var l = document.createElement('span'); l.className = 'ldo__l'; parent.appendChild(l); return l; }
  if (past) {
    line(msg).textContent = '오늘 함께해 주셔서 진심으로 감사드립니다.';
    line(msg).textContent = '보내주신 따뜻한 마음 오래도록 간직하겠습니다.';
    var top = root.querySelector('[data-ldo-top]'); if (top) top.textContent = 'Thank You';
  } else {
    var l1 = line(msg);
    when.textContent = kind === 'today' ? '오늘' : '내일';
    l1.appendChild(when);
    l1.appendChild(document.createTextNode('은 저희의 결혼식 날입니다.'));
    line(msg).textContent = '귀한 걸음 감사히 기다리겠습니다.';
  }

  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  root.classList.add(kind === 'today' ? 'is-today' : 'is-eve');
  var shown = false, card = root.querySelector('.ldo__date') || root;
  // 연락하기 창(지도 고르는 창처럼 작은 카드) — 바깥을 누르거나 Esc 로 닫는다.
  function closeSheet() { var sh = root.querySelector('[data-ldo-sheet]'); if (sh) sh.hidden = true; document.removeEventListener('keydown', onSheetKey); }
  function onSheetKey(e) { if (e.key === 'Escape') closeSheet(); }

  // [청첩장 보기] — 오프닝을 먼저 풀어 주고(뒤에서 연출이 시작된다), 이 페이지는 그 위에서 천천히 걷힌다.
  var left = false;
  function enter() {
    if (left) return; left = true;
    root.classList.remove('is-in'); root.classList.add('is-out');
    if (window.liltGate && typeof window.liltGate.release === 'function') window.liltGate.release();
    setTimeout(function () { root.hidden = true; }, 560);
  }

  /* 컨페티 — 당일에만, 열린 뒤 500ms 에 한 번. 화면 전체로 팡 터졌다가 천천히 흩날리며 떨어진다.
     ★ 원근감 — 조각마다 깊이(z)가 있다. 뒤쪽(z<1)은 작고 느리고 옅게 **글자 뒤**(앞 페이지 안쪽 캔버스)에서,
       앞쪽(z>1)은 크고 빠르게 **글자 앞**(화면 맨 위 캔버스)에서 날며 날아오는 동안 점점 커진다.
       중간은 뒤 캔버스에 둔다. 터지는 곳은 날짜 한가운데 + 아래 양쪽 모서리 둘(위로 비스듬히).
     알록달록한 선명한 색. 캔버스는 손길을 통과시키고, 조각이 다 사라지면 걷는다. 움직임 줄이기 기기는 생략한다. */
  function confetti() {
    if (reduce) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2), W = window.innerWidth, H = window.innerHeight;
    function layer(css, host) {
      var cv = document.createElement('canvas');
      cv.width = W * dpr; cv.height = H * dpr;
      cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;' + css;
      var g = cv.getContext('2d'); if (!g) return null;
      g.scale(dpr, dpr); host.appendChild(cv);
      return { cv: cv, g: g };
    }
    var back = layer('z-index:0;filter:blur(2.6px);', root), front = layer('z-index:8950', document.body);
    if (!back || !front) return;
    var COLORS = ['#ff5a6e', '#ffb42a', '#2fc9a0', '#3d9dff', '#a66bff', '#ff8a3d', '#ffe14d'];
    var r = card.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height * 0.5;
    var parts = [];
    function add(n, x, y, a0, spread, vmin, vmax) {
      for (var i = 0; i < n; i++) {
        var depth = Math.random(), z = depth < 0.45 ? 0.5 + Math.random() * 0.45 : depth < 0.72 ? 0.95 + Math.random() * 0.2 : 1.2 + Math.random() * 0.75;
        var a = a0 + (Math.random() - 0.5) * spread, v = (vmin + Math.random() * (vmax - vmin)) * (0.55 + 0.45 * z);
        parts.push({ x: x + (Math.random() - 0.5) * 24, y: y + (Math.random() - 0.5) * 24, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, ph: Math.random() * 6.28,
          z: z, rect: Math.random() < 0.6, w: 4 + Math.random() * 4, h: 7 + Math.random() * 6, rad: 2.2 + Math.random() * 1.8,
          rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3, c: COLORS[(Math.random() * COLORS.length) | 0], d: 0 });
      }
    }
    add(150, cx, cy, 0, 6.2832, 8, 26);                                   // 한가운데에서 사방으로 — 화면 끝까지 닿는다
    add(55, W * 0.06, H * 0.9, -Math.PI * 0.32, 0.9, 14, 30);              // 아래 왼쪽 모서리에서 비스듬히 위로
    add(55, W * 0.94, H * 0.9, -Math.PI * 0.68, 0.9, 14, 30);              // 아래 오른쪽 모서리에서
    parts.forEach(function (p, i) { p.d = i < 150 ? 0 : (6 + (i % 8)); }); // 모서리 조각은 살짝 늦게 터진다(프레임 지연)
    function clearAll() { [back, front].forEach(function (L) { L.g.clearRect(0, 0, W, H); }); }
    function frame() {
      clearAll();
      var alive = 0;
      for (var k = 0; k < parts.length; k++) {
        var p = parts[k];
        if (p.d > 0) { p.d--; alive++; continue; }
        p.age++;
        var drag = 0.965 + (p.z - 0.5) * 0.006;                            // 앞쪽은 덜 느려진다
        p.vx *= drag; p.vy = p.vy * drag + 0.12 * p.z;                    // 올라가며 힘이 빠지고 → 가라앉는다
        if (p.vy > 1.9 * p.z) p.vy = 1.9 * p.z + (p.vy - 1.9 * p.z) * 0.5; // 떨어지는 속도는 느슨하게(앞쪽은 조금 빠르게)
        p.x += p.vx + Math.sin(p.age / 18 + p.ph) * 0.7 * p.z; p.y += p.vy; p.rot += p.vr;
        var fade = p.age < 230 ? 1 : Math.max(0, 1 - (p.age - 230) / 70);
        if (fade <= 0 || p.y > H + 40 || p.x < -60 || p.x > W + 60) continue;
        alive++;
        // 원근 — 앞쪽은 날아오는 동안 커지고(최대 1.35배), 뒤쪽은 멀어지며 살짝 작아진다. 뒤쪽은 옅다.
        var grow = p.z > 1 ? 1 + Math.min(p.age, 60) / 60 * 0.35 : 1 - Math.min(p.age, 90) / 90 * 0.12;
        var L = p.z > 1.05 ? front : back;
        var g = L.g;
        g.save(); g.globalAlpha = fade * (p.z < 1 ? 0.55 + p.z * 0.35 : 1); g.translate(p.x, p.y); g.rotate(p.rot);
        g.scale(p.z * grow, p.z * grow * (Math.abs(Math.cos(p.age / 9 + p.ph)) * 0.75 + 0.25));   // 크기 × 팔랑이는 느낌
        g.fillStyle = p.c;
        if (p.rect) { g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); } else { g.beginPath(); g.arc(0, 0, p.rad, 0, 6.2832); g.fill(); }
        g.restore();
      }
      if (alive > 0) requestAnimationFrame(frame);
      else [back, front].forEach(function (L) { if (L.cv.parentNode) L.cv.parentNode.removeChild(L.cv); });
    }
    requestAnimationFrame(frame);
  }

  /* ★ 한 화면에 다 들어오게 — 글자 크기 설정·폰 글자 크기·인앱 브라우저 막대로 내용이 화면보다 길면 --k(크기·간격 배율)를 줄인다.
     잴 때만 min-height 를 풀어 내용 자체의 높이를 잰다. 화면이 바뀌면(돌리기·주소창·글꼴 늦게 도착) 1 부터 다시 잰다.
     .5 까지 줄여도 넘치면 그때는 스크롤된다(.ldo 는 overflow-y:auto). */
  var page = root.querySelector('.ldo__page'), fitRaf = 0;
  function fit() {
    if (!page || root.hidden) return;
    var avail = root.clientHeight;
    if (window.visualViewport && window.visualViewport.height) avail = Math.min(avail, window.visualViewport.height);
    if (!avail) return;
    page.style.minHeight = '0';
    var k = 1;
    root.style.setProperty('--k', '1');
    for (var i = 0; i < 14 && page.offsetHeight > avail && k > 0.5; i++) {
      k = Math.max(0.5, k * Math.min(0.98, Math.max(0.85, avail / page.offsetHeight)));
      root.style.setProperty('--k', k.toFixed(3));
    }
    page.style.minHeight = '';
  }
  function refit() { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(fit); }
  window.addEventListener('resize', refit);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', refit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit);

  function show() {
    if (shown) return; shown = true;
    root.hidden = false;
    fit();
    void root.offsetWidth;
    root.classList.add('is-in');
    if (kind === 'today') setTimeout(confetti, 500);   // 컨페티는 당일에만 — 하루 전에는 터뜨리지 않는다
  }

  /* 주소 복사 — 템플릿의 토스트(z-index 60)는 이 팝업 뒤에 깔려 보이지 않아, 팝업 안에 같은 문구의 토스트를 따로 둔다. */
  function copyText(text, done) {
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { if (document.execCommand('copy')) done(); } catch (er) { /* 복사 불가 — 주소는 지도 열기로 볼 수 있다 */ }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, fallback); } else { fallback(); }
  }
  root.addEventListener('click', function (e) {
    if (e.target.closest('[data-ldo-enter]')) { enter(); return; }
    var sheet = root.querySelector('[data-ldo-sheet]');
    if (e.target.closest('[data-ldo-contact]') && sheet) { sheet.hidden = false; document.addEventListener('keydown', onSheetKey); return; }
    if (e.target.closest('[data-ldo-sheet-close]') && sheet) { closeSheet(); return; }
    if (e.target.closest('.ldo__srow') && sheet) { setTimeout(closeSheet, 0); return; }
    var sn = e.target.closest('[data-ldo-snap]');
    if (sn) {
      // 시트가 있으면 이 페이지 위로 올려 띄운다(링크는 시트가 없을 때만 따라간다).
      if (window.liltSnap && typeof window.liltSnap.open === 'function') { e.preventDefault(); window.liltSnap.open(); }
      return;
    }
    var cp = e.target.closest('[data-ldo-copy]');
    if (!cp) return;
    copyText(cp.getAttribute('data-ldo-copy'), function () {
      var t = root.querySelector('.ldo__toast');
      if (!t) { t = document.createElement('div'); t.className = 'ldo__toast'; root.appendChild(t); }
      t.textContent = '주소를 복사했습니다'; t.classList.add('is-on');
      clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('is-on'); }, 1800);
    });
  });

  /* 막이 걷히면(오프닝은 아직 붙잡힌 채) 앞 페이지를 띄운다. 막이 없는 지면은 바로. */
  function go() { setTimeout(show, 250); }
  if (window.liltGate && typeof window.liltGate.soft === 'function') window.liltGate.soft(go); else go();
})();

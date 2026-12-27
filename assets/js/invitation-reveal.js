/*
 * 청첩장 등장 연출 — 08 과 같은 엔진(요소마다 다른 몸짓 + 시차). 01·02·03 이 쓴다.
 *
 * 쓰는 법(템플릿 맨 아래):
 *   liltReveal({
 *     blocks: '[data-reveal]',            // 덩어리 — 이 안의 **직계 자식**마다 연출이 붙는다
 *     map: [['.lbl', 'track'], ...],      // 자식이 이 선택자면 이 몸짓. 없으면 'up'
 *     zoom: '.cover__ph img',             // rise 판 안에서 살짝 확대됐다 제자리로 오는 사진
 *     deep: [['.greet em', 'track', 350]] // 덩어리 안 깊은 곳에 따로 붙일 것 [선택자, 몸짓, 지연]
 *   });
 *
 * 몸짓: up(흐림 걷히며 떠오름) · fade · wipe(왼쪽부터 쓸림) · track(자간이 모임) · rise(아래에서 걷힘)
 *       · twinkle(별 하나: 작게 시작해 커졌다가 제 크기로) · soft(투명도 + 10px 살며시 올라옴 + 아주 살짝 커짐 · 흐림 없음) · zoom · pop(톡 튀어나옴) · slidein(오른쪽에서 밀려옴) · stagger(자식이 차례로)
 *       · drop(글자가 위에서 한 자씩 떨어져 앉음) · bounce(한 자씩 짧게 통통 튕기며 섬) · type(타자기처럼 한 자씩 찍히고 커서가 깜빡임)
 * ⚠ drop·type 은 글자를 한 자씩 span 으로 쪼갠다 — 한 줄짜리 제목에만 쓸 것(고객이 쓰는 긴 글 금지).
 * ⚠ 시작 모습은 CSS 가 아니라 여기서 준다 — 스크립트가 죽으면 지면이 그대로 보인다(fail-open).
 * ⚠ 동작 줄이기면 아무것도 숨기지 않는다.
 * ⚠ track(자간)은 **한 줄짜리** 짧은 제목에만 건다 — 여러 줄 글에 걸면 자간이 바뀌는 동안 줄바꿈이 계속 달라져
 *   글자가 출렁인다(2026-09-30 · 인사말 제목에서 겪음). 여러 줄이면 up 을 쓴다.
 * ⚠ 시간은 lilt008.jsp 의 D 표와 같다. 420ms 아래로 내리지 말 것("휘릭" 한다고 지적받은 하한).
 */
(function () {
  'use strict';
  window.liltReveal = function (opt) {
    opt = opt || {};
    var REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var blocks = [].slice.call(document.querySelectorAll(opt.blocks || '[data-reveal]'));
    if (REDUCE || !blocks.length) return;
    var map = opt.map || [];

    function kind(el) {
      for (var i = 0; i < map.length; i++) if (el.matches(map[i][0])) return map[i][1];
      return 'up';
    }
    /* 1) 덩어리 안 자식에 몸짓을 단다. 시차 110ms, 900ms 에서 멈춘다(길면 스크롤로 지나가 버린다). */
    blocks.forEach(function (b) {
      var kids = [].slice.call(b.children).filter(function (el) {
        return el.getClientRects().length && !/^(SCRIPT|STYLE|TEMPLATE|LINK)$/.test(el.tagName)
          && getComputedStyle(el).position !== 'fixed';
      });
      if (!kids.length) kids = [b];
      var d = 0;
      kids.forEach(function (el) {
        if (el.hasAttribute('data-rv')) return;
        var k = kind(el);
        if (k === 'skip') return;
        el.setAttribute('data-rv', k); el.dataset.rvDelay = Math.min(d, 900); d += 110;
      });
    });
    (opt.deep || []).forEach(function (x) {
      [].forEach.call(document.querySelectorAll(x[0]), function (el) {
        if (!el.getClientRects().length) return;
        el.setAttribute('data-rv', x[1]); el.dataset.rvDelay = x[2] || 0;
      });
    });
    if (opt.zoom) [].forEach.call(document.querySelectorAll(opt.zoom), function (im) { im.setAttribute('data-rv', 'zoom'); im.dataset.rvDelay = 0; });

    /* 2) 엔진 */
    var orig = new Map();
    /* 글자 쪼개기 — 텍스트 노드만 한 자씩 span 으로 감싼다. */
    function splitChars(el) {
      if (el.__chars) return el.__chars;
      var out = [];
      (function walk(n) {
        [].slice.call(n.childNodes).forEach(function (c) {
          if (c.nodeType === 1) { walk(c); return; }
          if (c.nodeType !== 3 || !c.nodeValue) return;
          var frag = document.createDocumentFragment();
          c.nodeValue.split('').forEach(function (ch) {
            /* ⚠ 띄어쓰기도 span 으로 감싸 너비를 지킨다 — 제목 칸이 flex 면 공백만 남은 텍스트 조각을 브라우저가 버려
               단어가 붙었다(01 'SavetheDate'). */
            if (/\s/.test(ch)) { var gap = document.createElement('span'); gap.textContent = ' '; gap.style.whiteSpace = 'pre'; frag.appendChild(gap); return; }
            var sp = document.createElement('span'); sp.textContent = ch; sp.className = 'rv-ch'; frag.appendChild(sp); out.push(sp);
          });
          n.replaceChild(frag, c);
        });
      })(el);
      return (el.__chars = out);
    }
    function prepOne(el, t) {
      if (t === 'drop') {
        splitChars(el).forEach(function (sp) { var q = sp.style; q.display = 'inline-block'; q.opacity = '0'; q.transform = 'translate3d(0,-22px,0)'; q.filter = 'blur(3px)'; });
        orig.set(el, {}); return;
      }
      if (t === 'type') { splitChars(el).forEach(function (sp) { sp.style.visibility = 'hidden'; }); orig.set(el, {}); return; }
      if (t === 'bounce') { splitChars(el).forEach(function (sp) { sp.style.display = 'inline-block'; sp.style.opacity = '0'; }); orig.set(el, {}); return; }
      if (t === 'twinkle') { el.style.opacity = '0'; orig.set(el, {}); return; }
      var st = el.style;
      orig.set(el, { opacity: st.opacity, transform: st.transform, filter: st.filter, clipPath: st.clipPath, letterSpacing: st.letterSpacing, transition: st.transition });
      st.transition = 'none';
      if (t === 'up') { st.opacity = '0'; st.transform = 'translate3d(0,28px,0)'; st.filter = 'blur(6px)'; }
      else if (t === 'fade') st.opacity = '0';
      else if (t === 'soft') { st.opacity = '0'; st.transform = 'translate3d(0,10px,0) scale(.985)'; }
      else if (t === 'cell') { st.opacity = '0'; st.transform = 'translate3d(0,10px,0)'; }
      else if (t === 'wipe') { st.clipPath = 'inset(-40% 100% -40% -14%)'; st.filter = 'blur(2px)'; }
      else if (t === 'track') { st.opacity = '0'; st.letterSpacing = '0.55em'; }
      else if (t === 'rise') st.clipPath = 'inset(100% 0 0 0)';
      else if (t === 'zoom') st.transform = 'scale(1.28)';
      else if (t === 'pop') st.transform = 'scale(0)';
      else if (t === 'slidein') { st.opacity = '0'; st.transform = 'translate3d(70px,0,0)'; }
    }
    function prep(el) {
      var t = el.dataset.rv;
      if (t === 'stagger') { [].forEach.call(el.children, function (c) { prepOne(c, 'cell'); }); return; }
      prepOne(el, t);
    }
    var D = { up: 1200, fade: 1400, soft: 1400, cell: 700, wipe: 1000, track: 1700, rise: 1500, zoom: 2600, pop: 700, slidein: 1300 };
    /* 한 자씩 위에서 떨어진다 — 글자마다 45ms 늦게, 살짝 튕기듯 내려앉는다. */
    function dropChars(el, d) {
      splitChars(el).forEach(function (sp, i) {
        var q = sp.style, dd = d + i * 45;
        void sp.offsetWidth;
        q.transition = 'opacity 700ms ease ' + dd + 'ms, transform 900ms cubic-bezier(.34,1.4,.64,1) ' + dd + 'ms, filter 700ms ease ' + dd + 'ms';
        q.opacity = '1'; q.transform = 'none'; q.filter = 'none';
      });
    }
    /* 통통통 — 짧은 높이(12px)에서 떨어져 바닥에 한 번 튕기고 선다. 흐림 없이, 글자마다 55ms 박자.
       ⚠ 튕김은 전환(transition)으로는 못 낸다 — Web Animations 로 키프레임을 준다. 없는 브라우저는 그냥 보인다. */
    function bounceChars(el, d) {
      splitChars(el).forEach(function (sp, i) {
        if (!sp.animate) { sp.style.opacity = ''; return; }
        var a = sp.animate([
          { transform: 'translateY(-12px)', opacity: 0 },
          { transform: 'translateY(0)', opacity: 1, offset: .45 },
          { transform: 'translateY(-4px)', offset: .7 },
          { transform: 'translateY(0)', opacity: 1 }
        ], { duration: 460, delay: d + i * 55, easing: 'ease-out', fill: 'both' });
        a.onfinish = function () { sp.style.opacity = ''; a.cancel(); };
      });
    }
    /* 별 — 작게 시작해 원래보다 커졌다가(1.35) 제 크기로 돌아온다. 등장 한 번뿐이다(2026-09-30 · 회전·반짝·숨쉬기는 걷었다).
       Web Animations 가 없으면 그냥 보인다. */
    function twinkle(el, d) {
      if (!el.animate) { el.style.opacity = ''; return; }
      var a = el.animate([
        { transform: 'scale(.2)', opacity: 0 },
        { transform: 'scale(1.35)', opacity: 1, offset: .55 },
        { transform: 'scale(1)', opacity: 1 }
      ], { duration: 900, delay: d, easing: 'cubic-bezier(.22,.8,.3,1)', fill: 'both' });
      a.onfinish = function () { el.style.opacity = ''; a.cancel(); };
    }
    /* 타자기 — 한 자씩 찍히고(글자마다 75ms · 조금씩 들쭉날쭉), 끝에서 커서가 두어 번 깜빡이다 사라진다. */
    function typeChars(el, d) {
      var chars = splitChars(el), caret = document.createElement('span');
      caret.className = 'rv-caret'; caret.setAttribute('aria-hidden', 'true');
      caret.style.cssText = 'display:inline-block;width:1px;height:1em;margin-left:2px;margin-right:-3px;vertical-align:-.12em;background:currentColor;opacity:.8;';
      var t = d;
      setTimeout(function () { (chars[0] ? chars[0].parentNode : el).insertBefore(caret, chars[0] || null); }, d);
      chars.forEach(function (sp, i) {
        t += 60 + ((i * 37) % 5) * 8;
        setTimeout(function () { sp.style.visibility = ''; if (sp.nextSibling !== caret) sp.parentNode.insertBefore(caret, sp.nextSibling); }, t);
      });
      var blink = 0;
      setTimeout(function () {
        var k = setInterval(function () { caret.style.opacity = (blink++ % 2) ? '.8' : '0'; if (blink > 5) { clearInterval(k); caret.remove(); } }, 260);
      }, t + 120);
    }
    function revealOne(el, t, d) {
      if (t === 'drop') { dropChars(el, d); return; }
      if (t === 'type') { typeChars(el, d); return; }
      if (t === 'bounce') { bounceChars(el, d); return; }
      if (t === 'twinkle') { twinkle(el, d); return; }
      var o = orig.get(el); if (!o) return;
      var st = el.style, dur = D[t] || 1000;
      var E = t === 'wipe' ? 'cubic-bezier(.45,.05,.25,1)' : t === 'pop' ? 'cubic-bezier(.34,1.56,.64,1)'
            : t === 'soft' ? 'cubic-bezier(.22,.61,.36,1)' : 'cubic-bezier(.16,.84,.24,1)';
      void el.offsetWidth;
      st.transition = ['opacity', 'transform', 'filter', 'clip-path', 'letter-spacing'].map(function (q) { return q + ' ' + dur + 'ms ' + E + ' ' + d + 'ms'; }).join(', ');
      st.opacity = o.opacity; st.transform = o.transform; st.filter = o.filter; st.letterSpacing = o.letterSpacing;
      if (t === 'wipe') st.clipPath = 'inset(-40% -14% -40% -14%)';
      if (t === 'rise') st.clipPath = 'inset(0% 0 0 0)';
      setTimeout(function () {
        st.transition = o.transition;
        if (t === 'wipe' || t === 'rise') st.clipPath = o.clipPath;
      }, d + dur + 80);
    }
    function reveal(el) {
      var t = el.dataset.rv, d = +(el.dataset.rvDelay || 0);
      if (t === 'stagger') { var step = +(el.dataset.rvStep || 20); [].forEach.call(el.children, function (c, i) { revealOne(c, 'cell', d + i * step); }); return; }
      revealOne(el, t, d);
    }
    var rvEls = [].slice.call(document.querySelectorAll('[data-rv]'));
    rvEls.forEach(prep);
    var wait = rvEls.slice();
    function open(el) { var i = wait.indexOf(el); if (i < 0) return; wait.splice(i, 1); reveal(el); }
    /* rise 판은 잘려 있어 옵저버가 안쪽 사진을 '안 보임'으로 잰다 — 판을 열 때 안쪽도 함께 연다. */
    function openWith(el) { open(el); [].forEach.call(el.querySelectorAll('[data-rv]'), open); }
    var hasIO = 'IntersectionObserver' in window;
    if (hasIO) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (!e.isIntersecting) return; io.unobserve(e.target); openWith(e.target); });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
      rvEls.forEach(function (el) { io.observe(el); });
    }
    /* ⚠ 옵저버는 교차 **상태가 바뀔 때만** 부른다 — 편집 미리보기가 보던 자리로 스크롤을 되돌리면
         아래에 있던 것이 콜백 없이 위로 건너뛴다. 그래서 스크롤마다 남은 것을 직접 훑는다. */
    function sweep() {
      if (!wait.length) return;
      var vh = window.innerHeight || 800;
      /* 맨 끝까지 내렸으면 화면 안에 든 것은 다 연다(2026-12-14) — 맨 아래 푸터(06·04 의 .lilt-sign)는 바닥에서 70px 쯤이라
         화면이 크면(키 890px 넘는 PC 창 등) 92% 선을 끝내 못 넘어 투명한 채로 남았다. */
      var line = (window.scrollY + vh >= document.documentElement.scrollHeight - 4) ? vh : vh * 0.92;
      for (var i = wait.length - 1; i >= 0; i--) {
        var el = wait[i];
        if (el.getBoundingClientRect().top < line) openWith(el);
      }
    }
    /* ⚠ 훑기를 스크롤마다 **곧바로** 돌리지 말 것 — 아직 안 열린 것이 수십~수백 개인 첫 구간에서는
         한 프레임에 그만큼의 getBoundingClientRect 가 몰려 스크롤이 턱턱 걸린다(03 표지 뜯기에서 겪음).
         관찰자가 있으면 훑기는 안전망이라 조금 늦어도 된다 — 180ms 로 묶는다. 없으면 한 프레임에 한 번. */
    var queued = false;
    function askSweep() {
      if (queued) return;
      queued = true;
      var run = function () { queued = false; sweep(); };
      if (hasIO) setTimeout(run, 180); else requestAnimationFrame(run);
    }
    sweep();
    window.addEventListener('scroll', askSweep, { passive: true });
    window.addEventListener('resize', askSweep);
    setTimeout(sweep, 3000);   // 관찰자가 한 번도 안 도는 환경(백그라운드 탭·일부 웹뷰)
  };
})();

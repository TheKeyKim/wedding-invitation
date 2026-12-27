/* 혼주 줄 — 긴 이름 대응(2026-12-15 · 외국인 혼주 시안 확정). 한국어 청첩장용.
   규칙(시안):
     1. 먼저 재 보고, 지금 모양에 다 들어가면 그대로 둔다(한국 이름은 예전과 같다).
     2. 한 줄형(이름 칸을 세로로 맞추는 격자 — 02~09 · 11 · 12)이 안 들어가면 그 청첩장만 「쌓기형」으로 바꾼다:
        혼주 줄(혼주 · 혼주의 관계) 위 → 신랑·신부 이름 아래, 가운데 정렬(.lilt-pstack · .lilt-prow — 살갗은 invitation-fonts.css).
     3. 한쪽만 길어도 양쪽을 같이 바꾼다(격자 하나에 클래스를 건다).
     4. 그래도 길면 「 · 」 뒤에서만 줄이 나뉜다 — 이름은 한 사람씩 .lilt-pn 으로 묶여 있다(뷰모델 parentNamesHtml).
     5. 글자는 줄이지 않는다 — 그래서 01 · 11 · 12 의 「글자 줄이기」를 걷었다.
   두 칸형(01 · 10 — 이름 아래 혼주)은 이미 쌓는 꼴이라 4번만 해당한다(여기서 할 일이 없다).
   ⚠ 일본어·중국어 청첩장은 invitation-ja/zhs/zht.js 의 parentsFit 이 같은 클래스로 따로 맞춘다 — 여기서는 비켜 선다.
   ⚠ 영문 청첩장(.par-en)은 「Daughter of / A & B」로 이미 쌓여 있다 — 대상이 아니다. */
(function () {
  var lang = (document.documentElement.getAttribute('lang') || 'ko').toLowerCase();
  if (lang.indexOf('ja') === 0 || lang.indexOf('zh') === 0) return;

  var CLS = ['lilt-pstack', 'lilt-prow'];

  function lineCount(node) {
    var rg = document.createRange(); rg.selectNodeContents(node);
    var ys = [];
    Array.prototype.forEach.call(rg.getClientRects(), function (r) { if (r.width > 0.5 && r.height > 0) ys.push(r.top + r.height / 2); });
    ys.sort(function (a, b) { return a - b; });
    var n = 0, last = -1e9;
    ys.forEach(function (y) { if (y - last > 6) n++; last = y; });
    return n;
  }

  /* 격자형 혼주 줄 — 이름 묶음(.lilt-pn)이 든 .gp 의 행(display:contents)과 그 행들을 담은 격자 */
  function grids() {
    var out = [];
    Array.prototype.forEach.call(document.querySelectorAll('.gp'), function (gp) {
      if (!gp.querySelector('.lilt-pn') || gp.closest('.par-en, .pgrid')) return;
      var row = gp.parentElement;
      if (!row || getComputedStyle(row).display !== 'contents') return;
      var g = row.parentElement;
      while (g && getComputedStyle(g).display === 'contents') g = g.parentElement;
      if (!g) return;
      var hit = null;
      out.forEach(function (x) { if (x.g === g) hit = x; });
      if (!hit) { hit = { g: g, rows: [] }; out.push(hit); }
      if (hit.rows.indexOf(row) < 0) hit.rows.push(row);
    });
    return out;
  }

  function fit() {
    CLS.forEach(function (c) { Array.prototype.forEach.call(document.querySelectorAll('.' + c), function (e) { e.classList.remove(c); }); });
    grids().forEach(function (x) {
      var g = x.g, gb = g.getBoundingClientRect();
      if (!gb.width) return;
      var bad = g.scrollWidth > g.clientWidth + 1;                     // 줄바꿈을 막아 둔 격자(11 · 12)는 옆으로 넘친다
      x.rows.forEach(function (r) {
        Array.prototype.forEach.call(r.children, function (k) {
          var kb = k.getBoundingClientRect();
          if (!kb.width) return;
          if (kb.right > gb.right + 1 || kb.left < gb.left - 1) bad = true;
          if (lineCount(k) > 1) bad = true;                             // 칸 안에서 꺾임(02~09)
        });
      });
      if (!bad) return;
      g.classList.add('lilt-pstack');
      x.rows.forEach(function (r) { r.classList.add('lilt-prow'); });
    });
  }

  var t = null;
  function later() { clearTimeout(t); t = setTimeout(fit, 100); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fit); else fit();
  window.addEventListener('load', fit);
  window.addEventListener('resize', later);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  setTimeout(fit, 700);
  window.liltParentsFit = fit;
})();

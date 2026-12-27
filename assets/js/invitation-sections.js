/* ═══════════════════════════════════════════════════════════════════════════
   마음 전하실 곳 · 연락하기 · 참석 회신(기본형)의 동작 — 전 템플릿 공통.
   마크업은 `_accountlist.jspf` · `_contactlist.jspf` · `_rsvpinline.jspf`,
   살갗은 `invitation-sections.css`. 정본은 LILT_008 의 동작이다(2026-09-28).

   ⚠ 이 파일을 쓰는 템플릿은 제 토글·회신 스크립트를 **지운다.** 둘 다 두면 같은 버튼에
     핸들러가 둘 붙어 한 번 누를 때 값이 두 칸 돈다.
   ⚠ 토스트는 템플릿마다 생김새가 달라 여기서 만들지 않는다 — 템플릿이 `window.liltToast`
     를 내어 두면 부르고, 없으면 조용히 넘어간다.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function cl(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function toast(msg) { if (typeof window.liltToast === 'function') window.liltToast(msg); }

  function init() {
    /* ═══ 신랑측 / 신부측 토글 — 계좌와 연락처가 **따로** 기억한다 ═══
       ⚠ 한 쌍으로 묶지 말 것: 계좌에서 신부를 보다가 연락처로 내려갔을 때 거기까지 신부로
         바뀌어 있으면, 하객은 자기가 누른 적 없는 화면을 보게 된다. */
    var PAIRS = [
      ['#acctSide', '#acctFirst', '#acctSecond'],
      ['#ctSide', '#ctFirst', '#ctSecond']
    ];
    PAIRS.forEach(function (sel) {
      var box = $(sel[0]); if (!box || box.dataset.secBound) return;
      box.dataset.secBound = '1';
      var first = $(sel[1]), second = $(sel[2]);
      box.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-side]'); if (!b) return;
        var isFirst = b.getAttribute('data-side') === 'first';
        /* 이미 보고 있는 쪽을 다시 누르면 아무것도 하지 않는다 — 연출이 헛돈다. */
        if (b.classList.contains('on')) return;
        $$('button', box).forEach(function (x) { x.classList.toggle('on', x === b); });
        if (first) first.hidden = !isFirst;
        if (second) second.hidden = isFirst;
        /* 전환 — 새로 보이는 쪽의 행이 누른 탭 방향에서 차례로 스민다(앞 탭은 왼쪽, 뒤 탭은 오른쪽에서).
           ⚠ fill 은 backwards — 끝나면 행에 아무것도 남기지 않는다(등장 연출의 인라인 값과 겹치지 않게). */
        var shown = isFirst ? first : second;
        if (shown && shown.animate && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
          [].forEach.call(shown.children, function (row, n) {
            row.animate([{ opacity: 0, transform: 'translateX(' + (isFirst ? -12 : 12) + 'px)' }, { opacity: 1, transform: 'none' }],
              { duration: 560, delay: n * 70, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'backwards' });
          });
        }
      });
    });

    /* ═══ R.S.V.P — 성함·구분·참석 여부·인원 네 항목 전부 필수(전 템플릿 공통 규칙) ═══ */
    var root = $('#rsvpSection'); if (!root) return;
    /* 카드 유형이면 이 스크립트는 빠진다 — 회신은 `invitation-rsvp-card.js` 가 맡는다.
       ⚠ 섹션 **안**에 폼이 있는지로 본다. 카드는 지면 끝에 있어 이 시점엔 아직 없다. */
    var formEl = root.querySelector('#rsvpForm'); if (!formEl) return;
    if (formEl.dataset.secBound) return;
    formEl.dataset.secBound = '1';

    var slug = root.getAttribute('data-slug') || '';
    var nameEl = $('#rsvpName'), sideEl = $('#rsvpSide'), attEl = $('#rsvpAtt');
    var countRow = $('#rsvpCountRow'), countEl = $('#rsvpCount');
    var submit = $('#rsvpSubmit'), errEl = $('#rsvpErr');
    var doneEl = $('#rsvpDone'), gotEl = $('#rsvpGot');
    if (!sideEl || !attEl) return;
    var side = null, attend = null, count = 1, sent = false;

    var SIDE = [
      { v: sideEl.getAttribute('data-first-v'), t: sideEl.getAttribute('data-first') },
      { v: sideEl.getAttribute('data-second-v'), t: sideEl.getAttribute('data-second') }
    ];
    var ATT = [{ v: 'YES', t: '참석할게요' }, { v: 'NO', t: '참석이 어렵습니다' }];

    function fail(m) { if (errEl) { errEl.textContent = m; errEl.hidden = false; } }
    function clearErr() { if (errEl) errEl.hidden = true; }
    function sync() {
      if (countRow) countRow.hidden = attend !== 'YES';
      if (window.liltShuttle) liltShuttle.sync(attend, count);
      if (submit) submit.disabled = !(side && attend && nameEl && nameEl.value.trim());
    }

    sideEl.addEventListener('click', function () {
      var i = side == null ? 0 : (SIDE[0].v === side ? 1 : 0);
      side = SIDE[i].v; sideEl.textContent = SIDE[i].t; clearErr(); sync();
    });
    attEl.addEventListener('click', function () {
      var i = attend == null ? 0 : (attend === 'YES' ? 1 : 0);
      attend = ATT[i].v; attEl.textContent = ATT[i].t; clearErr(); sync();
    });
    if (nameEl) nameEl.addEventListener('input', function () { clearErr(); sync(); });

    function setCount(n) { count = cl(n, 1, 10); if (countEl) countEl.textContent = String(count); if (window.liltShuttle) liltShuttle.sync(attend, count); }
    var minus = $('#rsvpMinus'), plus = $('#rsvpPlus');
    if (minus) minus.addEventListener('click', function () { setCount(count - 1); });
    if (plus) plus.addEventListener('click', function () { setCount(count + 1); });
    sync();

    /* 이미 회신한 기기면(로컬 저장 + 서버 쿠키) 완료 화면을 먼저 보여 준다. 거기서 다시 쓸 수 있다.
       ⚠ 쿠키는 값이 아니라 **이름만** 본다. */
    var KEY = 'lilt_rsvp_' + slug;
    var GOT = 'lilt_rsvp_got_' + slug;   // 보낸 내용 — 다시 들어와도 보여 준다(카드·팝업과 같은 칸)
    var COOKIE = 'prsvp_' + slug.replace(/[^A-Za-z0-9]/g, '');
    function hasCookie() {
      return document.cookie.split(';').some(function (c) { return c.trim().indexOf(COOKIE + '=') === 0; });
    }
    function showDone(summary, no) {
      sent = true;
      try { localStorage.setItem(KEY, '1'); } catch (e) { /* 사생활 보호 모드 */ }
      formEl.hidden = true;
      if (doneEl) doneEl.hidden = false;
      var helloEl = document.getElementById('rsvpDoneText');
      if (helloEl) helloEl.textContent = no ? '보내주신 마음 감사히 간직하겠습니다.' : '소중한 걸음, 기다리고 있겠습니다.';
      if (gotEl) gotEl.textContent = summary || '';
    }
    function showForm() {
      sent = false;
      try { localStorage.removeItem(KEY); localStorage.removeItem(GOT); } catch (e) { /* 사생활 보호 모드 */ }
      formEl.hidden = false;
      if (doneEl) doneEl.hidden = true;
      sync();   /* ⚠ 다시 쓸 때 버튼 잠금을 반드시 푼다 — 제출하며 disabled 로 잠가 뒀다. */
    }
    var already = false;
    try { already = localStorage.getItem(KEY) === '1'; } catch (e) { /* 사생활 보호 모드 */ }
    if (hasCookie()) already = true;
    if (already) {
      var saved = null;
      try { saved = JSON.parse(localStorage.getItem(GOT) || 'null'); } catch (e) {}
      showDone(saved && saved.got ? saved.got : null, !!(saved && saved.no));
    }

    var again = $('#rsvpAgain');
    if (again) again.addEventListener('click', showForm);

    if (submit) submit.addEventListener('click', function () {
      if (sent) return;
      var name = nameEl ? nameEl.value.trim() : '';
      if (!side) { fail('신랑 측 · 신부 측 중 하나를 골라 주세요.'); return; }
      if (!attend) { fail('참석 여부를 선택해 주세요.'); return; }
      if (!name) { fail('성함을 입력해 주세요.'); return; }
      if (window.liltShuttle) { var lshGate = liltShuttle.gate(attend); if (lshGate === true) return; if (lshGate) { fail(lshGate); return; } }
      clearErr();
      submit.disabled = true;
      fetch('/api/public/invitations/' + encodeURIComponent(slug) + '/rsvp', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attendance: attend,
          headCount: attend === 'YES' ? count : 0,
          shuttleCount: window.liltShuttle ? liltShuttle.count() : undefined,
          shuttleExtra: window.liltShuttle ? liltShuttle.extra() : undefined,
          guestName: name,
          side: side
        })
      }).then(function (r) {
        /* 첫 회신 201 · 수정 200 — `r.ok` 로 받는다(201 로 좁히면 수정이 실패로 보인다). */
        if (r.ok || r.status === 409) {
          var sideText = (SIDE[0].v === side ? SIDE[0].t : SIDE[1].t);
          var tail = attend === 'NO' ? '불참' : (count + '명 참석');
          if (window.liltShuttle) tail += liltShuttle.tail();   // ' · 전세버스 N명' / ' · 전세버스 미탑승'(md §4)
          var got = name + ' 님 · ' + sideText.replace(/ *측$/, ' 측') + ' · ' + tail;
          try { localStorage.setItem(GOT, JSON.stringify({ got: got, no: attend === 'NO' })); } catch (e) {}
          showDone(got, attend === 'NO');
          toast(attend === 'NO' ? '회신 감사합니다' : '참석 의사가 전달되었습니다. 감사합니다');
          return;
        }
        submit.disabled = false;
        fail(r.status === 429 ? '요청이 많습니다. 잠시 후 다시 시도해 주세요.' : '제출에 실패했습니다.');
      }).catch(function () { submit.disabled = false; fail('네트워크 오류가 발생했습니다.'); });
    });
  }

  if (document.readyState !== 'loading') init();
  else document.addEventListener('DOMContentLoaded', init);
})();

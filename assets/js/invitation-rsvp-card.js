/* 참석 회신 — **카드 유형**(지면 가운데 카드)과 **팝업 전체 화면**을 함께 모는 모듈. 전 템플릿 공통 동작.
   마크업 `_rsvpcard.jspf`(한 벌을 두 자리에 쓴다) · 살갗 `invitation-rsvp-card.css` · 근거 `rsvp-modal.md`.

   ★ 한 지면에 폼이 **둘** 설 수 있다 — 지면 폼(기본형 섹션 또는 카드)과 팝업 폼.
     그래서 모든 찾기는 **제 뿌리 안**(`root.querySelector`)이고, 팝업 벌에는 id 가 아예 없다(`data-rc-*` 손잡이).
   ★ 팝업은 **자라나며** 열린다 — 봉투 편지·플로팅 버튼·지면 버튼이 준 자리에서 전체 화면까지(`clip-path`).
   ⚠ 담기는 값·검증·API 는 기본형(각 템플릿의 지면 폼)과 **같다**. 네 항목 전부 필수다.
   ⚠ 이미 회신한 기기면 열자마자 완료 문구를 보여 준다(로컬 저장 + 서버 쿠키).
   ⚠ 회신 뒤에도 다시 보낼 수 있다 — 서버는 같은 행을 갱신한다(전 템플릿 공통 규칙). */
(function () {
  function make(root, pop) {
    var slug = root.getAttribute('data-slug') || '';
    function q(s) { return root.querySelector(s); }
    var panelEl = q('[data-rc-panel]');
    var nameEl = q('[data-rc-name]');
    var attBox = q('[data-rc-att]');
    var sideBox = q('[data-rc-side]');
    var countWrap = q('[data-rc-countwrap]');
    var countEl = q('[data-rc-count]');
    var submit = q('[data-rc-submit]');
    var errEl = q('[data-rc-err]');
    var formEl = q('[data-rc-form]');
    var doneEl = q('[data-rc-done]');
    var doneText = q('[data-rc-donetext]');
    var gotEl = q('[data-rc-got]');
    if (!attBox || !sideBox) return null;

    /* 전세버스는 **이 폼의 것**을 쥔다 — 지면 폼의 것(`window.liltShuttle`)과 섞이면 안 된다. */
    var shPanel = q('[data-lsh-step]');
    function sh() { return shPanel && window.liltShuttleOf ? window.liltShuttleOf(shPanel) : null; }

    var side = null, attend = null, count = 1, sent = false;
    var sideText = '';

    function toast(m) { (window.liltToast || function () {})(m); }
    function fail(m) { if (errEl) { errEl.textContent = m; errEl.hidden = false; } }
    function clearErr() { if (errEl) errEl.hidden = true; }
    function clamp(n, lo, hi) { return n < lo ? lo : (n > hi ? hi : n); }
    function tell() { document.dispatchEvent(new CustomEvent('lilt:rsvp')); }   // 플로팅 버튼이 듣는다

    /* 한 묶음에서 하나만 켠다 — 누른 버튼에 `.on`, 나머지는 뗀다. */
    function wire(box, onPick) {
      [].forEach.call(box.querySelectorAll('button'), function (b) {
        b.addEventListener('click', function () {
          [].forEach.call(box.querySelectorAll('button'), function (x) { x.classList.remove('on'); });
          b.classList.add('on');
          onPick(b.getAttribute('data-v'), (b.textContent || '').trim());
          clearErr(); sync();
        });
      });
    }
    function sync() {
      if (countWrap) countWrap.classList.toggle('is-off', attend === 'NO');
      var s = sh(); if (s) s.sync(attend, count);
    }
    wire(attBox, function (v) { attend = v; });
    wire(sideBox, function (v, t) { side = v; sideText = t; });

    function setCount(n) {
      count = clamp(n, 1, 10);
      if (countEl) countEl.textContent = String(count);
      var s = sh(); if (s) s.sync(attend, count);
    }
    var minus = q('[data-rc-minus]'), plus = q('[data-rc-plus]');
    if (minus) minus.addEventListener('click', function () { setCount(count - 1); });
    if (plus) plus.addEventListener('click', function () { setCount(count + 1); });
    if (nameEl) nameEl.addEventListener('input', clearErr);
    sync();

    /* ── 열고 닫기 ──
       팝업은 준 자리(봉투 편지·플로팅 버튼·지면 버튼)에서 **전체 화면까지 자라난다**. */
    var opened = false, closeT = null;
    /** 자라나고 오므라드는 **시작·끝 자리**를 판 안쪽 좌표로 적어 둔다. 열 때 한 번 재고, 닫을 때 그 자리로 되돌아간다. */
    function setFrom(from) {
      if (!pop || !panelEl) return;
      /* ⚠ **판 안쪽 좌표**로 잰다 — 판은 PC 에서 지면 폭(`--rf-w`)으로 좁아져 가운데 서므로
         화면 좌표를 그대로 쓰면 왼쪽으로 치우친 자리에서 자라난다. */
      var pb = panelEl.getBoundingClientRect();
      /* 준 자리가 없으면(코드로 바로 연 경우) 판 아래 가운데 작은 네모에서 자라난다 */
      if (!from) {
        var w = Math.min(120, pb.width * 0.4), h = 90;
        from = { top: pb.bottom - h - 24, bottom: pb.bottom - 24,
                 left: pb.left + (pb.width - w) / 2, right: pb.left + (pb.width + w) / 2 };
      }
      root.style.setProperty('--rf-t', Math.max(0, from.top - pb.top) + 'px');
      root.style.setProperty('--rf-l', Math.max(0, from.left - pb.left) + 'px');
      root.style.setProperty('--rf-r', Math.max(0, pb.right - from.right) + 'px');
      root.style.setProperty('--rf-b', Math.max(0, pb.bottom - from.bottom) + 'px');
    }
    function open(from) {
      if (opened) return;
      opened = true;
      clearTimeout(closeT);
      root.classList.remove('is-shrink');
      root.hidden = false;
      document.body.style.overflow = 'hidden';     // 뒤 지면이 같이 밀리지 않게
      if (from && from.getBoundingClientRect) from = from.getBoundingClientRect();
      setFrom(from);
      if (pop && panelEl) {
        root.classList.add('is-grow');
        /* 두 틀 뒤에 걷는다 — 한 틀만 쉬면 브라우저가 시작 모습을 안 그리고 건너뛴다 */
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { root.classList.remove('is-grow'); });
        });
      }
      var s = sh(); if (s && s.rescan) s.rescan();
      tell();
    }
    /** 닫기 — 팝업은 **열린 자리로 다시 오므라든다**(2026-10-12 지시: 열 때만 연출이 있었다). */
    function close() {
      if (root.hidden) { opened = false; return; }
      opened = false;
      if (pop && panelEl) {
        root.classList.add('is-shrink');
        clearTimeout(closeT);
        closeT = setTimeout(function () {
          root.hidden = true;
          root.classList.remove('is-shrink', 'is-grow');
          document.body.style.overflow = '';
          /* ⚠ **다 오므라든 뒤에 한 번 더 알린다** — 닫힘이 연출만큼 늦어져서, 시작할 때 쏜 알림만으로는
               플로팅 버튼이 「아직 열려 있다」로 보고 돌아오지 않는다(2026-10-12에 겪음). */
          tell();
        }, 440);                                   // 살갗의 `.rc--pop.is-shrink` 와 한 벌
      } else {
        root.hidden = true;
        document.body.style.overflow = '';
      }
      tell();
    }
    [].forEach.call(document.querySelectorAll(pop ? '[data-rf-open]' : '[data-rc-open]'), function (b) {
      b.addEventListener('click', function () { open(b); });
    });
    [].forEach.call(root.querySelectorAll('[data-rc-close]'), function (b) {
      b.addEventListener('click', close);
    });
    /* 전체 화면의 [← 이전] — 한 단계 뒤로. 전세버스 둘째 단계면 첫 단계로 돌아가고, 아니면 닫는다. */
    [].forEach.call(root.querySelectorAll('[data-rc-back]'), function (b) {
      b.addEventListener('click', function () {
        var s = sh();
        if (s && s.back && s.back()) return;
        close();
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !root.hidden) close();
    });

    /* ── 이미 회신했는가 ── */
    var KEY = 'lilt_rsvp_' + slug;
    /* 보낸 내용 한 줄 — **다시 열었을 때 보여 주려고** 따로 적어 둔다(2026-10-12 지시).
       ⚠ `KEY` 는 손대지 않는다 — 템플릿 스크립트 8곳과 플로팅 버튼이 `'1'` 인지로 보고 있다. */
    var GOT = 'lilt_rsvp_got_' + slug;
    var COOKIE = 'prsvp_' + slug.replace(/[^A-Za-z0-9]/g, '');
    function hasCookie() {
      return document.cookie.split(';').some(function (c) { return c.trim().indexOf(COOKIE + '=') === 0; });
    }
    function showDone(summary, no) {
      sent = true;
      try { localStorage.setItem(KEY, '1'); } catch (e) {}
      if (formEl) formEl.hidden = true;
      if (doneEl) doneEl.hidden = false;
      if (doneText) {
        doneText.textContent = no ? '보내주신 마음 감사히 간직하겠습니다.' : '소중한 걸음, 기다리고 있겠습니다.';
      }
      if (gotEl) gotEl.textContent = summary || '';
      tell();
    }
    /* 팝업에서 보냈으면 **지면 쪽 폼도** 회신을 마친 모습이어야 한다(2026-10-12 지시).
       지면 폼은 템플릿마다 제 스크립트가 몰지만 id 는 한 벌로 같다 — 완료 화면으로 갈아 끼운다. */
    function markPageDone(summary, no) {
      var f = document.getElementById('rsvpForm');
      var d = document.getElementById('rsvpDone');
      if (f && !f.closest('[data-rf]')) f.hidden = true;
      if (d && !d.closest('[data-rf]')) {
        d.hidden = false;
        var t = document.getElementById('rsvpDoneText'), g = document.getElementById('rsvpGot');
        if (t) t.textContent = no ? '보내주신 마음 감사히 간직하겠습니다.' : '소중한 걸음, 기다리고 있겠습니다.';
        if (g) g.textContent = summary || '';
      }
    }
    function showForm() {
      sent = false;
      try { localStorage.removeItem(KEY); localStorage.removeItem(GOT); } catch (e) {}
      if (formEl) formEl.hidden = false;
      if (doneEl) doneEl.hidden = true;
      clearErr(); sync(); tell();
    }
    var already = false;
    try { already = localStorage.getItem(KEY) === '1'; } catch (e) {}
    if (hasCookie()) already = true;
    if (already) {
      /* 다시 열면 **보낸 내용까지** 보여 준다 — 인사 한 줄만 뜨면 무엇을 보냈는지 알 수 없다. */
      var saved = null;
      try { saved = JSON.parse(localStorage.getItem(GOT) || 'null'); } catch (e) {}
      showDone(saved && saved.got ? saved.got : '', !!(saved && saved.no));
    }

    var again = q('[data-rc-again]');
    if (again) again.addEventListener('click', showForm);

    /* ── 보내기 ── 검증 순서는 핸드오프 §검증 그대로. */
    if (submit) submit.addEventListener('click', function () {
      if (sent) return;
      var name = nameEl ? nameEl.value.trim() : '';
      if (!name) { fail('성함을 입력해 주세요.'); return; }
      if (!side) { fail('구분을 선택해 주세요.'); return; }
      if (!attend) { fail('참석 여부를 선택해 주세요.'); return; }
      var s = sh();
      if (s) { var lshGate = s.gate(attend); if (lshGate === true) return; if (lshGate) { fail(lshGate); return; } }
      clearErr();
      submit.disabled = true;
      fetch('/api/public/invitations/' + encodeURIComponent(slug) + '/rsvp', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attendance: attend,
          headCount: attend === 'YES' ? count : 0,
          shuttleCount: s ? s.count() : undefined,

          shuttleExtra: s ? s.extra() : undefined,
          guestName: name,
          side: side
        })
      }).then(function (r) {
        /* 첫 회신 201 · 수정 200 — r.ok 로 받는다(201 로 좁히면 수정이 실패로 보인다) */
        if (r.ok || r.status === 409) {
          var tail = attend === 'NO' ? '불참' : (count + '명 참석');
          if (s) tail += s.tail();                 // ' · 전세버스 N명' / ' · 전세버스 미탑승'(md §4)
          var got = name + ' 님 · ' + sideText + ' · ' + tail;
          sent = true;
          try {
            localStorage.setItem(KEY, '1');
            localStorage.setItem(GOT, JSON.stringify({ got: got, no: attend === 'NO' }));
          } catch (e) {}
          markPageDone(got, attend === 'NO');
          if (pop) {
            /* 전체 화면 팝업은 **완료 화면을 세우지 않는다**(2026-10-12 지시) — 바로 닫고,
               묻던 쪽지와 **같은 종이**로 보낸 내용과 인사를 띄운다(3초 뒤 저절로 닫힌다). */
            close();
            var hello = attend === 'NO' ? '보내주신 마음 감사히 간직하겠습니다.' : '소중한 회신 감사합니다.';
            var env = window.liltRsvpEnvelope;
            if (!(env && env.done && env.done(got, hello))) toast(hello);   // 쪽지가 없으면 토스트로
          } else {
            showDone(got, attend === 'NO');   // 다시 열면 완료 화면(보낸 내용 + 다시 작성하기)
            /* 카드형도 팝업과 똑같이 — 카드는 바로 닫고, 같은 쪽지에 보낸 내용과 인사를 띄워 3초 막대가 줄면 저절로 닫는다
               (2026-12-17 지시 「카드형도 그렇게」). 쪽지가 없는 지면이면 예전처럼 카드 안 완료 화면 + 토스트. */
            var env2 = window.liltRsvpEnvelope;
            if (env2 && env2.done) {
              close();
              if (!env2.done(got, attend === 'NO' ? '보내주신 마음 감사히 간직하겠습니다.' : '소중한 회신 감사합니다.')) toast(attend === 'NO' ? '회신 감사합니다.' : '회신을 보냈습니다.');
            } else {
              toast(attend === 'NO' ? '회신 감사합니다.' : '회신을 보냈습니다.');
            }
          }
          return;
        }
        submit.disabled = false;
        if (r.status === 429) { fail('요청이 많습니다. 잠시 후 다시 시도해 주세요.'); return; }
        fail('제출에 실패했습니다. 잠시 후 다시 시도해 주세요.');
      }).catch(function () { submit.disabled = false; fail('네트워크 오류가 발생했습니다.'); });
    });

    return {
      open: open,
      close: close,
      isOpen: function () { return !root.hidden; },
      replied: function () { return sent; }
    };
  }

  var cardEl = document.getElementById('rsvpCard');
  var popEl = document.querySelector('[data-rf]');
  if (cardEl) window.liltRsvpCard = make(cardEl, false);
  if (popEl) window.liltRsvpFull = make(popEl, true);
})();

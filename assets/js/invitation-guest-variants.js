(function () {
  'use strict';

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  function notify(message) {
    if (typeof window.liltToast === 'function') {
      window.liltToast(message);
      return;
    }
    var el = document.getElementById('toast');
    if (!el) return;
    var text = el.querySelector('span');
    (text || el).textContent = message;
    el.classList.add('show');
    clearTimeout(el._gbvTimer);
    el._gbvTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function randomPassword() {
    var bytes = new Uint8Array(12);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
      return Array.prototype.map.call(bytes, function (n) {
        return n.toString(16).padStart(2, '0');
      }).join('');
    }
    return (Date.now().toString(36) + Math.random().toString(36).slice(2) + 'liltguestbook').slice(0, 24);
  }

  /* ⚠ 서버의 `GuestView.dateText`(yyyy.MM.dd)와 **같은 꼴**이어야 한다 — 다르면 방금 쓴 글만
     날짜 모양이 다르다가 새로고침하면 슬쩍 바뀐다. */
  function todayText(value) {
    var date = value ? new Date(value) : new Date();
    if (Number.isNaN(date.getTime())) date = new Date();
    if (document.documentElement.lang === 'en') return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    return date.getFullYear() + '.' + String(date.getMonth() + 1).padStart(2, '0')
      + '.' + String(date.getDate()).padStart(2, '0');
  }

  function make(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text != null) el.textContent = text;
    return el;
  }

  ready(function () {
    [].slice.call(document.querySelectorAll('[data-gbv]')).forEach(init);
  });

  function init(root) {
    var style = root.getAttribute('data-style') || 'minimal';
    var slug = root.getAttribute('data-slug') || '';
    var storageKey = 'lilt-gb-mine:' + slug;
    var mine = {};
    var expanded = false;
    var modal = document.querySelector('[data-gbv-modal]');
    /* ⚠ 작성 팝업은 **body 바로 아래**로 옮긴다. 조각이 방명록 섹션 안에 박혀 있으면 그 섹션이 만든 쌓임 층(z-index) 안에 갇혀,
       푸터 글자·눈송이(03)처럼 더 높은 층의 요소가 팝업 종이 위로 비쳐 보였다(2026-11-03 03번 지적). */
    if (modal && modal.parentNode !== document.body) {
      /* 옮기면 섹션에서 물려받던 글 정렬·색·글꼴을 잃으므로(제목이 가운데에서 왼쪽으로 갔다) 옮기기 전에 값을 적어 둔다. */
      var inherited = window.getComputedStyle(modal);
      ['textAlign', 'color', 'fontFamily', 'fontWeight', 'letterSpacing'].forEach(function (k) { modal.style[k] = inherited[k]; });
      document.body.appendChild(modal);
    }
    var previousOverflow = '';

    try { mine = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; }
    catch (ignore) { mine = {}; }

    function saveMine() {
      try { localStorage.setItem(storageKey, JSON.stringify(mine)); }
      catch (ignore) {}
    }

    /*
     * 지우기 버튼(✕)은 **비밀번호가 걸린 글이면 늘 보인다.**
     *
     * ⚠ 예전에는 "이 브라우저에서 쓴 글"에만 띄웠는데(localStorage), 그러면 비밀번호로
     *   남긴 하객이 제 글을 지울 수가 없다 — 폰을 바꾸거나 캐시를 지우면 그만이다.
     *   내 글이면 눌러서 바로, 남의 기기에서 쓴 글이면 비밀번호를 받아 지운다.
     */
    function ownButtons() {
      [].slice.call(root.querySelectorAll('[data-gbv-del]')).forEach(function (button) {
        var row = button.closest('[data-id]');
        var own = !!(row && mine[row.getAttribute('data-id')]);
        button.hidden = false;
        button.setAttribute('aria-label', own ? '내 메시지 삭제' : '이 메시지 지우기');
      });
    }

    /* 흐르던 띠를 다시 흘려보낸다 — 비밀번호 줄이 닫히거나 실패했을 때 부른다. */
    function resumeBands() {
      [].slice.call(root.querySelectorAll('.gbv-ribbon__row.is-paused')).forEach(function (row) {
        row.classList.remove('is-paused');
      });
    }

    /* 비밀번호 한 줄 — ✕ 를 누른 글 안에 열린다(맞으면 204, 틀리면 403). */
    function askPassword(row, button) {
      var host = row.querySelector('.gbv-chat__bubble') || row;
      var open = host.querySelector('[data-gbv-pw]');
      /* 리본은 띠가 흐르는 중이라 비밀번호를 칠 수가 없다 — 그 줄을 세워 둔다. */
      var band = row.closest ? row.closest('.gbv-ribbon__row') : null;
      if (open) {
        open.remove();
        if (band) band.classList.remove('is-paused');
        return;                                         // 다시 누르면 닫는다
      }
      if (band) band.classList.add('is-paused');
      var box = make('div', 'gbv-pw');
      box.setAttribute('data-gbv-pw', '');
      var input = document.createElement('input');
      input.type = 'password';
      input.maxLength = 30;
      input.placeholder = '비밀번호';
      input.autocomplete = 'off';
      input.className = 'gbv-pw__in';
      input.setAttribute('aria-label', '삭제 비밀번호');
      var go = make('button', 'gbv-pw__go', '삭제');
      go.type = 'button';
      box.appendChild(input);
      box.appendChild(go);
      host.appendChild(box);
      /* ⚠ 여기서 focus() 를 부르지 말 것 — 아이폰은 글자가 16px 보다 작은 칸에 포커스가 가면
         지면을 **확대**해 버린다. 칸이 눈앞에 열렸으니 누를지는 하객이 정한다(2026-09-27). */
      go.addEventListener('click', function () {
        if (!input.value) return;
        removeEntry(row, input.value, button, box);
      });
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') { event.preventDefault(); go.click(); }
      });
    }

    function removeEntry(row, password, button, box) {
      var id = row.getAttribute('data-id');
      button.disabled = true;
      fetch('/api/public/invitations/' + encodeURIComponent(slug) + '/guestbook/' + encodeURIComponent(id), {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: password })
      }).then(function (response) {
        if (response.status === 403) throw new Error('403');
        if (response.status !== 204) throw new Error(String(response.status));
        /* 리본은 같은 글을 여러 장 복제해 흘리므로 같은 id 를 **전부** 걷는다. */
        [].slice.call(root.querySelectorAll('[data-id]')).forEach(function (candidate) {
          if (candidate.getAttribute('data-id') === id) candidate.remove();
        });
        delete mine[id];
        saveMine();
        syncMinimal();
        syncNotes();
        syncEmptyAndTotal();
        notify('메시지를 삭제했습니다');
      }).catch(function (error) {
        button.disabled = false;
        if (box) { box.remove(); }
        /* ⚠ 세워 둔 띠를 **반드시 다시 흘려보낸다** — 안 풀면 지우기를 한 번 눌렀다 말았을 때
           방명록이 영영 멈춰 선다(2026-09-27 지적). 성공 경로는 카드가 사라지니 무관하다. */
        resumeBands();
        notify(String(error.message) === '403' ? '비밀번호가 맞지 않습니다' : '삭제하지 못했습니다. 다시 시도해 주세요.');
      });
    }

    function ids() {
      var found = {};
      [].slice.call(root.querySelectorAll('[data-id]')).forEach(function (row) {
        found[row.getAttribute('data-id')] = true;
      });
      return Object.keys(found);
    }

    function syncEmptyAndTotal() {
      var total = ids().length;
      var empty = root.querySelector('[data-gbv-empty]');
      if (empty) empty.hidden = total !== 0;
      var count = root.querySelector('[data-gbv-total]');
      if (count) count.textContent = total + ' MESSAGES';
    }

    /* 대화창은 제 높이 안에서 스크롤한다(CSS `.gbv-chat`). 최신 글이 바닥이라
       처음 열 때와 글을 보낸 뒤에는 바닥으로 내려 둔다.
       ⚠ `scrollIntoView` 를 쓰지 말 것 — 지면까지 함께 끌고 가 청첩장이 멋대로 움직인다.
         움직이는 것은 이 상자의 `scrollTop` 뿐이다. */
    function chatToBottom(smooth) {
      if (style !== 'chat') return;
      var chat = root.querySelector('[data-gbv-list]');
      if (!chat) return;
      /* 위쪽 페이드는 넘칠 때만 — 글이 두어 개뿐인데 첫 말풍선이 흐려지면 그냥 흐릿해 보인다. */
      chat.classList.toggle('is-scrollable', chat.scrollHeight > chat.clientHeight + 2);
      /* 맨 위에 닿으면 흐림을 걷는다(is-top) — 위에 더 없는데 첫 글쓴이 이름이 가려졌다(2026-12-17). */
      if (!chat._gbvTop) {
        chat._gbvTop = function () { chat.classList.toggle('is-top', chat.scrollTop <= 2); };
        chat.addEventListener('scroll', chat._gbvTop, { passive: true });
      }
      chat._gbvTop();
      if (smooth && chat.scrollTo) { chat.scrollTo({ top: chat.scrollHeight, behavior: 'smooth' }); return; }
      chat.scrollTop = chat.scrollHeight;
      chat._gbvTop();
    }

    function syncMinimal() {
      if (style !== 'minimal') return;
      var rows = [].slice.call(root.querySelectorAll('.gbv-min__row'));
      rows.forEach(function (row, index) {
        row.classList.toggle('is-hidden', !expanded && index >= 3);
      });
      var more = root.querySelector('[data-gbv-more]');
      if (more) {
        more.hidden = rows.length <= 3;
        more.textContent = expanded ? '접기' : '더 보기 (' + Math.max(0, rows.length - 3) + ')';
      }
      syncEmptyAndTotal();
    }

    function syncNotes() {
      if (style !== 'notes') return;
      var rows = [].slice.call(root.querySelectorAll('.note'));
      rows.forEach(function (row, index) {
        row.classList.toggle('is-hid', !expanded && index >= 3);
      });
      var more = root.querySelector('[data-gbv-more]');
      var bar = root.querySelector('[data-gbv-more-bar]');
      if (more) {
        more.hidden = rows.length <= 3;
        more.textContent = expanded ? '접기' : '더보기 (' + Math.max(0, rows.length - 3) + ')';
      }
      if (bar) bar.hidden = rows.length <= 3;
      syncEmptyAndTotal();
    }

    function openModal() {
      if (!modal) return;
      previousOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      var field = modal.querySelector('textarea');
      setTimeout(function () { if (field) field.focus(); }, 80);
    }

    function closeModal() {
      if (!modal) return;
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden', 'true');
      document.documentElement.style.overflow = previousOverflow;
    }

    function minimalRow(entry) {
      var row = make('article', 'gbv-min__row');
      row.setAttribute('data-id', entry.id);
      var head = make('div', 'gbv-min__head');
      head.appendChild(make('span', 'gbv-min__name-t', entry.authorName));
      head.appendChild(make('span', 'gbv-min__date', entry.dateText));
      row.appendChild(head);
      row.appendChild(make('p', 'gbv-min__msg', entry.message));
      var del = make('button', 'gbv-del', '✕');
      del.type = 'button';
      del.setAttribute('data-gbv-del', '');
      del.setAttribute('aria-label', '내 메시지 삭제');
      row.appendChild(del);
      return row;
    }

    /* ⚠ 조각(`_guestvariants.jspf`)과 **같은 짜임**이어야 한다 — 이름은 말풍선 위,
       일시·지우기는 말풍선 옆이다. 어긋나면 방금 쓴 말풍선만 모양이 다르다가
       새로고침하면 슬쩍 바뀐다. */
    function chatRow(entry) {
      var row = make('article', 'gbv-chat__entry is-new');
      row.setAttribute('data-id', entry.id);
      row.appendChild(make('span', 'gbv-chat__name', entry.authorName));
      var line = make('div', 'gbv-chat__row');
      var bubble = make('div', 'gbv-chat__bubble');
      bubble.appendChild(make('p', 'gbv-chat__msg', entry.message));
      line.appendChild(bubble);
      var meta = make('div', 'gbv-chat__meta');
      var del = make('button', 'gbv-del', '✕');
      del.type = 'button';
      del.setAttribute('data-gbv-del', '');
      del.setAttribute('aria-label', '내 메시지 삭제');
      meta.appendChild(del);
      meta.appendChild(make('span', 'gbv-chat__date', entry.dateText));
      line.appendChild(meta);
      row.appendChild(line);
      return row;
    }

    function notesRow(entry) {
      var row = make('article', 'note');
      row.setAttribute('data-id', entry.id);
      row.appendChild(make('span', 'note__tape'));
      row.appendChild(make('p', 'note__msg', entry.message));
      var foot = make('div', 'note__ft');
      foot.appendChild(make('em', '', 'from'));
      foot.appendChild(make('b', '', entry.authorName));
      foot.appendChild(make('span', '', entry.dateText));
      row.appendChild(foot);
      var del = make('button', 'note__x', '✕');
      del.type = 'button';
      del.setAttribute('data-gbv-del', '');
      del.setAttribute('aria-label', '내 메시지 삭제');
      row.appendChild(del);
      return row;
    }

    function ribbonCard(entry) {
      var card = make('article', 'gbv-ribbon__card');
      card.setAttribute('data-id', entry.id);
      card.appendChild(make('p', 'gbv-ribbon__msg', entry.message));
      var from = make('div', 'gbv-ribbon__from');
      from.appendChild(make('em', '', 'from'));
      from.appendChild(make('b', '', entry.authorName));
      from.appendChild(make('span', 'gbv-ribbon__date', entry.dateText));
      card.appendChild(from);
      if (entry.hasDelete !== false) {
        var del = make('button', 'gbv-del gbv-ribbon__x', '✕');
        del.type = 'button';
        del.setAttribute('data-gbv-del', '');
        del.setAttribute('aria-label', '이 메시지 지우기');
        card.appendChild(del);
      }
      return card;
    }

    function ribbonEntries() {
      var result = [], seen = {};
      var top = root.querySelector('[data-gbv-track="top"]');
      if (!top) return result;
      [].slice.call(top.querySelectorAll('[data-id]')).forEach(function (card) {
        var id = card.getAttribute('data-id');
        if (seen[id]) return;
        seen[id] = true;
        result.push({
          id: id,
          message: (card.querySelector('.gbv-ribbon__msg') || {}).textContent || '',
          authorName: (card.querySelector('.gbv-ribbon__from b') || {}).textContent || '',
          /* ⚠ 작성일과 지우기 여부도 같이 읽는다 — 빠뜨리면 글을 하나 쓰는 순간
             먼저 있던 카드들의 날짜가 사라지고, 비밀번호 없는 글에도 ✕ 가 생긴다. */
          dateText: (card.querySelector('.gbv-ribbon__date') || {}).textContent || '',
          hasDelete: !!card.querySelector('[data-gbv-del]')
        });
      });
      return result;
    }

    /* 띠는 한 줄이다(조각도 한 줄만 그린다). 안쪽은 같은 목록을 **두 벌** 이어 붙여
       -50% 까지 흘린 뒤 되감는다 — 그래야 이음매 없이 도는 것처럼 보인다.
       ⚠ 글이 두어 개뿐이면 한 벌이 화면보다 좁아, 마지막 카드가 지나간 뒤 **빈 화면이
         길게 이어지다** 되감긴다. 그래서 한 벌이 화면을 넘길 때까지 같은 글을 이어 붙이고,
         벌 끝에는 짧은 틈(.gbv-ribbon__gap)만 둔다 — 한 바퀴 돌면 곧바로 다시 흐른다.
       ⚠ 벌이 길어진 만큼 시간도 늘려야 속도가 그대로다. 폭으로 재서 정한다(px/초 고정). */
    /* px/초. ⚠ 19 로 뒀더니 카드 한 장이 지나가는 데 13초라 "안 도는 것 같다"는 말을 들었다
       (2026-09-28 실측: 2.5초에 47px). 읽을 수 있으면서 흐르는 게 보이는 걸음은 이쯤이다. */
    var RIBBON_SPEED = 32;
    function fillRibbon(track, entries) {
      var row = track.parentNode;
      /* ⚠ 기준은 **띠 폭 그대로**다(2026-12-23). 예전엔 +40px 여유를 둬서, 03 처럼 띠가 화면 끝까지
         닿는 템플릿에서 글 두 개(394px)가 화면(390px)을 살짝 넘는데도 「멈춤」으로 판정됐다 —
         흐르지도 않고, 가운데 정렬이라 양끝 카드가 잘린 채 서 있었다. 넘치면 흐르고, 다 들어가면 선다. */
      var need = (row && row.clientWidth ? row.clientWidth : 360) + 1;
      track.textContent = '';
      entries.forEach(function (entry) { track.appendChild(ribbonCard(entry)); });

      /* ⚠ 글이 적어 한 벌이 화면보다 좁으면 **거기서 멈춘다.**
         예전에는 화면이 찰 때까지 같은 글을 이어 붙였는데, 글이 하나뿐인 청첩장에서 똑같은
         카드가 서너 장 나란히 서서 "중복으로 올라갔나" 싶어졌다(2026-09-28 지적).
         흐를 만큼 길지 않으면 흐르지 않는 편이 정직하다 — 그대로 세워 둔다. */
      if (track.scrollWidth < need) {
        if (row && row.classList) row.classList.add('is-still');
        return;
      }
      if (row && row.classList) row.classList.remove('is-still');

      /* 여기서부터는 한 벌이 이미 화면을 넘는다 — 같은 목록을 **한 벌 더** 이어 붙여
         -50% 까지 흘린 뒤 되감는다(이음매 없이 도는 것처럼 보인다). */
      track.appendChild(make('span', 'gbv-ribbon__gap'));
      var unit = track.scrollWidth;                 // 한 벌(틈 포함) 폭
      entries.forEach(function (entry) { track.appendChild(ribbonCard(entry)); });
      track.appendChild(make('span', 'gbv-ribbon__gap'));
      root.style.setProperty('--gbv-speed', Math.max(12, Math.round(unit / RIBBON_SPEED)) + 's');
    }
    function renderRibbon(entries) {
      var track = root.querySelector('[data-gbv-track="top"]');
      if (!track || !entries.length) return;
      fillRibbon(track, entries);
    }

    function insertEntry(entry) {
      if (style === 'minimal') {
        var minList = root.querySelector('[data-gbv-list]');
        if (minList) minList.insertBefore(minimalRow(entry), minList.firstChild);
        expanded = false;
        syncMinimal();
      } else if (style === 'notes') {
        var notes = root.querySelector('[data-gbv-list]');
        if (notes) notes.insertBefore(notesRow(entry), notes.firstChild);
        expanded = false;
        syncNotes();
      } else if (style === 'chat') {
        /* ⚠ 채팅만 **맨 아래**에 붙인다 — 입력창이 아래에 있어서 위에 끼우면 방금 쓴 말풍선이
           화면 밖으로 밀려 "안 써졌나" 싶어진다. 좌우 번갈이(nth-child)도 위에 끼우면
           기존 말풍선까지 전부 뒤집힌다. 조각(`_guestvariants.jspf`)도 오래된 글을 위에 그린다. */
        var chat = root.querySelector('[data-gbv-list]');
        if (chat) chat.appendChild(chatRow(entry));
        chatToBottom(true);
        syncEmptyAndTotal();
      } else {
        var entries = ribbonEntries();
        entries.unshift(entry);
        renderRibbon(entries);
        syncEmptyAndTotal();
      }
      ownButtons();
    }

    [].slice.call(root.querySelectorAll('[data-gbv-open]')).forEach(function (button) {
      button.addEventListener('click', openModal);
    });
    if (modal) {
      [].slice.call(modal.querySelectorAll('[data-gbv-close]')).forEach(function (button) {
        button.addEventListener('click', closeModal);
      });
      document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && modal.classList.contains('open')) closeModal();
      });
    }

    var more = root.querySelector('[data-gbv-more]');
    if (more) {
      more.addEventListener('click', function () {
        expanded = !expanded;
        /* ⚠ 두 함수를 **다 부른다** — 각자 자기 유형이 아니면 곧장 돌아온다. 미니멀 것만 부르던 때는
           기본형(03·05·08 의 쪽지)의 [더보기]가 눌러도 아무 일이 없었다(2026-10-15 전수 점검). */
        syncMinimal();
        syncNotes();
      });
    }

    var form = style === 'minimal' || style === 'chat'
      ? root.querySelector('[data-gbv-form]')
      : (modal && modal.querySelector('[data-gbv-form]'));

    if (form) {
      var message = form.elements.message;
      var author = form.elements.authorName;
      /* ⚠ 삭제 비밀번호는 **하객이 직접 정한다** — 예전에는 난수를 만들어 이 브라우저에만
         넣어 두었는데, 그러면 기기를 바꾸거나 캐시를 지운 순간 제 글을 못 지운다.
         (칸이 없는 옛 조각과도 맞물리게 폴백은 남겨 둔다.) */
      var pw = form.elements.password;
      var submit = form.querySelector('[type="submit"]');
      var counter = form.querySelector('[data-gbv-count]');
      var error = form.querySelector('[data-gbv-error]');
      /* 한도는 마크업(`maxlength`)에서 읽는다 — 여기에 숫자를 또 박으면 한도를 고칠 때
         조각과 스크립트가 어긋나 "50자까지"라면서 카운터만 200 을 세게 된다. */
      var limit = parseInt(message.getAttribute('maxlength'), 10) || 100;

      function syncForm() {
        var length = message.value.length;
        if (counter) counter.textContent = length + ' / ' + limit;
        submit.disabled = !(message.value.trim() && author.value.trim() && (!pw || pw.value.trim()));
        if (error) error.hidden = true;
      }

      message.addEventListener('input', syncForm);
      author.addEventListener('input', syncForm);
      if (pw) pw.addEventListener('input', syncForm);
      syncForm();

      form.addEventListener('submit', function (event) {
        event.preventDefault();
        var messageValue = message.value.trim();
        var authorValue = author.value.trim();
        if (!messageValue || !authorValue || submit.disabled) return;

        var password = (pw && pw.value.trim()) || randomPassword();
        submit.disabled = true;
        fetch('/api/public/invitations/' + encodeURIComponent(slug) + '/guestbook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ authorName: authorValue, message: messageValue, password: password })
        }).then(function (response) {
          if (!response.ok) throw new Error(String(response.status));
          return response.json();
        }).then(function (body) {
          var id = String(body.id || ('local-' + Date.now()));
          mine[id] = password;
          saveMine();
          insertEntry({
            id: id,
            authorName: body.authorName || authorValue,
            message: body.message || messageValue,
            dateText: todayText(body.createdAt)
          });
          form.reset();
          syncForm();
          closeModal();
          notify('메시지를 남겼습니다');
        }).catch(function () {
          submit.disabled = false;
          if (error) {
            error.textContent = '등록하지 못했습니다. 잠시 후 다시 시도해 주세요.';
            error.hidden = false;
          } else {
            notify('등록하지 못했습니다. 잠시 후 다시 시도해 주세요.');
          }
        });
      });
    }

    root.addEventListener('click', function (event) {
      var button = event.target.closest('[data-gbv-del]');
      if (!button || !root.contains(button)) return;
      var row = button.closest('[data-id]');
      var id = row && row.getAttribute('data-id');
      if (!id) return;
      var password = mine[id];
      /* 내 글이면 바로, 아니면 비밀번호를 받아서 — 두 경로 모두 같은 API 를 쓴다. */
      if (password) removeEntry(row, password, button, null);
      else askPassword(row, button);
    });

    ownButtons();
    syncMinimal();
    syncNotes();
    syncEmptyAndTotal();
    chatToBottom();
    /* 띠는 조각이 두 벌만 찍어 준다 — 화면 폭을 알아야 몇 벌이 필요한지 정해지므로
       여기서 한 번 다시 그린다(빈 화면이 길게 이어지지 않도록). */
    if (style === 'ribbon') renderRibbon(ribbonEntries());
    /* 서체가 늦게 오면 카드 폭이 바뀐다 — 다 온 뒤 다시 재서, 흐를지 말지가 **뒤바뀔 때만** 새로 그린다.
       ⚠ 무조건 새로 그리면 흐르던 띠가 처음 자리로 튀고, 열어 둔 비밀번호 줄(is-paused)도 날아간다. */
    if (style === 'ribbon' && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        var row = root.querySelector('.gbv-ribbon__row');
        var track = row && row.querySelector('[data-gbv-track]');
        if (!track || row.classList.contains('is-paused')) return;
        var still = row.classList.contains('is-still');
        var setWidth = still ? track.scrollWidth : track.scrollWidth / 2;
        if (still !== (setWidth < row.clientWidth + 1)) renderRibbon(ribbonEntries());
      });
    }
    /* 서체가 늦게 오면 말풍선 높이가 달라져 바닥이 어긋난다 — 다 온 뒤 한 번 더 내린다. */
    window.addEventListener('load', function () { chatToBottom(); });
  }
})();

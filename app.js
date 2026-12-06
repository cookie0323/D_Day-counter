(function () {
  'use strict';

  var STORAGE_KEY = 'ddayCounterItems';
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var COLORS = [
    ['#2563eb', '#7c3aed'],
    ['#0d9488', '#16a34a'],
    ['#ea580c', '#db2777'],
    ['#c026d3', '#6d28d9'],
    ['#e11d48', '#f97316'],
    ['#0e7490', '#2563eb'],
    ['#d97706', '#dc2626'],
    ['#475569', '#0f766e']
  ];

  var $ = function (id) { return document.getElementById(id); };
  var listEl = $('list');
  var listScreen = $('list-screen');
  var formScreen = $('form-screen');
  var titleEl = $('title');
  var dateEl = $('date');
  var memoEl = $('memo');
  var hintEl = $('date-hint');
  var errorEl = $('error');
  var starsEl = $('stars');
  var colorsEl = $('colors');
  var micBtn = $('mic');

  var DEFAULT_HINT = '직접 입력하거나 마이크를 눌러 말해 주세요. 입력하면 남은 일수가 표시돼요.';
  var items = load();
  var selStars = 3;
  var selColor = 0;

  /* ---------- 저장 ---------- */
  function load() {
    try {
      var data = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (e) { /* 저장 공간이 없거나 막혀 있으면 이번 세션에서만 유지 */ }
  }

  /* ---------- 날짜 계산 ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function todayStart() {
    var d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function makeISO(y, m, d) {
    var dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return y + '-' + pad(m) + '-' + pad(d);
  }

  function daysLeft(iso) {
    var p = iso.split('-').map(Number);
    return Math.round((new Date(p[0], p[1] - 1, p[2]) - todayStart()) / 86400000);
  }

  function formatDate(iso) {
    var p = iso.split('-').map(Number);
    var dow = DAYS[new Date(p[0], p[1] - 1, p[2]).getDay()];
    return p[0] + '.' + pad(p[1]) + '.' + pad(p[2]) + ' (' + dow + ')';
  }

  function ddayLabel(n) {
    return n === 0 ? 'D-DAY' : 'D-' + n;
  }

  /* 글로 쓰거나 음성으로 말한 날짜를 해석한다. 해석하지 못하면 null */
  function parseDate(text) {
    var s = String(text).replace(/\s+/g, '');
    var now = todayStart();
    var m;

    m = s.match(/^(\d{4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})\.?$/) ||
        s.match(/^(\d{4})년(\d{1,2})월(\d{1,2})일?$/);
    if (m) return makeISO(+m[1], +m[2], +m[3]);

    m = s.match(/^(\d{1,2})월(\d{1,2})일?$/) ||
        s.match(/^(\d{1,2})[.\-\/](\d{1,2})\.?$/);
    if (m) {
      var iso = makeISO(now.getFullYear(), +m[1], +m[2]);
      if (iso && daysLeft(iso) < 0) iso = makeISO(now.getFullYear() + 1, +m[1], +m[2]);
      return iso;
    }
    return null;
  }

  /* ---------- 목록 ---------- */
  function refresh() {
    items = items.filter(function (it) { return daysLeft(it.date) >= 0; });
    items.sort(function (a, b) {
      return daysLeft(a.date) - daysLeft(b.date) || b.stars - a.stars;
    });
    save();
    $('today').textContent = todayStart().toLocaleDateString('ko-KR', {
      year: 'numeric', month: 'long', day: 'numeric', weekday: 'long'
    });
    render();
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function buildCard(it, featured) {
    var c = COLORS[it.color] || COLORS[0];
    var card = el('article', 'card' + (featured ? ' featured' : ''));
    card.style.background = 'linear-gradient(135deg, ' + c[0] + ', ' + c[1] + ')';

    if (featured) card.appendChild(el('span', 'badge', '가장 가까운 일정'));

    var top = el('div', 'card-top');
    var info = el('div', 'card-info');
    info.appendChild(el('p', 'card-title', it.title));
    var meta = formatDate(it.date) + (it.memo ? ' · ' + it.memo : '');
    info.appendChild(el('p', 'card-meta', meta));
    top.appendChild(info);
    top.appendChild(el('span', 'dday', ddayLabel(daysLeft(it.date))));
    card.appendChild(top);

    var stars = el('div', 'card-stars', '★'.repeat(it.stars) + '☆'.repeat(5 - it.stars));
    stars.setAttribute('aria-label', '중요도 5점 만점에 ' + it.stars + '점');
    card.appendChild(stars);
    return card;
  }

  function render() {
    listEl.replaceChildren();

    if (!items.length) {
      var empty = el('div', 'empty');
      empty.appendChild(el('strong', '', '첫 D-Day를 만들어 보세요'));
      empty.appendChild(el('span', '', '날짜를 입력하면 남은 일수를 자동으로 세어 드려요.'));
      empty.appendChild(document.createElement('br'));
      var btn = el('button', '', '일정 추가');
      btn.type = 'button';
      btn.addEventListener('click', openForm);
      empty.appendChild(btn);
      listEl.appendChild(empty);
      return;
    }

    items.forEach(function (it, i) {
      listEl.appendChild(buildCard(it, i === 0));
      if (i === 0 && items.length > 1) listEl.appendChild(el('div', 'divider'));
    });
  }

  /* ---------- 일정 추가 화면 ---------- */
  function buildStars() {
    starsEl.replaceChildren();
    for (var i = 1; i <= 5; i++) {
      var b = el('button', 'star', i <= selStars ? '★' : '☆');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(i === selStars));
      b.setAttribute('aria-label', i + '점');
      b.dataset.n = i;
      starsEl.appendChild(b);
    }
  }

  function buildColors() {
    colorsEl.replaceChildren();
    COLORS.forEach(function (c, i) {
      var b = el('button', 'swatch');
      b.type = 'button';
      b.style.background = 'linear-gradient(135deg, ' + c[0] + ', ' + c[1] + ')';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(i === selColor));
      b.setAttribute('aria-label', '색상 ' + (i + 1));
      b.dataset.i = i;
      colorsEl.appendChild(b);
    });
  }

  function setHint(text, kind) {
    hintEl.textContent = text;
    hintEl.className = 'hint' + (kind ? ' ' + kind : '');
  }

  function updateDatePreview() {
    var text = dateEl.value.trim();
    if (!text) { setHint(DEFAULT_HINT); return null; }
    var iso = parseDate(text);
    if (!iso) { setHint('날짜를 인식하지 못했어요. 예: 2026.12.12', 'bad'); return null; }
    var n = daysLeft(iso);
    if (n < 0) { setHint(formatDate(iso) + '은 이미 지난 날짜예요.', 'bad'); return null; }
    setHint(formatDate(iso) + '으로 인식했어요 · ' + ddayLabel(n), 'ok');
    return iso;
  }

  function openForm() {
    titleEl.value = '';
    dateEl.value = '';
    memoEl.value = '';
    selStars = 3;
    selColor = 0;
    errorEl.textContent = '';
    setHint(DEFAULT_HINT);
    buildStars();
    buildColors();
    listScreen.hidden = true;
    formScreen.hidden = false;
    titleEl.focus();
  }

  function closeForm() {
    formScreen.hidden = true;
    listScreen.hidden = false;
  }

  function saveItem() {
    var title = titleEl.value.trim();
    var iso = updateDatePreview();
    if (!title) { errorEl.textContent = '제목을 입력해 주세요.'; titleEl.focus(); return; }
    if (!iso) { errorEl.textContent = '올바른 날짜를 입력해 주세요.'; dateEl.focus(); return; }

    items.push({
      id: Date.now().toString(36),
      title: title,
      date: iso,
      memo: memoEl.value.trim(),
      stars: selStars,
      color: selColor
    });
    refresh();
    closeForm();
  }

  /* ---------- 음성 입력 ---------- */
  function startVoice() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setHint('이 브라우저는 음성 입력을 지원하지 않아요. 직접 입력해 주세요.', 'bad'); return; }

    var rec = new SR();
    rec.lang = 'ko-KR';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    micBtn.classList.add('listening');
    micBtn.textContent = '듣는 중';

    rec.onresult = function (e) {
      dateEl.value = e.results[0][0].transcript;
      updateDatePreview();
    };
    rec.onerror = function () { setHint('음성을 인식하지 못했어요. 다시 시도해 주세요.', 'bad'); };
    rec.onend = function () {
      micBtn.classList.remove('listening');
      micBtn.textContent = '마이크';
    };
    rec.start();
  }

  /* ---------- 이벤트 ---------- */
  $('open-form').addEventListener('click', openForm);
  $('close-form').addEventListener('click', closeForm);
  $('save').addEventListener('click', saveItem);
  micBtn.addEventListener('click', startVoice);
  dateEl.addEventListener('input', updateDatePreview);

  starsEl.addEventListener('click', function (e) {
    var n = parseInt(e.target.dataset.n, 10);
    if (n) { selStars = n; buildStars(); }
  });
  colorsEl.addEventListener('click', function (e) {
    if (e.target.dataset.i !== undefined) { selColor = parseInt(e.target.dataset.i, 10); buildColors(); }
  });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) refresh();
  });
  setInterval(refresh, 60000);

  refresh();
})();

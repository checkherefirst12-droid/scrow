/* الشاشات والتفاعل. كل الحسابات تأتي من Core. */
{
  const C = Core;
  const app = document.getElementById('app');
  const $ = id => document.getElementById(id);
  const esc = x => String(x).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const num = x => `<bdi dir="ltr">${x}</bdi>`;

  let state;
  let active = null;      // { r, p, slot } الخانة المفتوحة للإدخال
  let draft = '';         // ما يُكتب الآن
  let fresh = true;       // أول رقم يستبدل القديم
  let shown = 0;          // عدد الراوندات الظاهرة؛ يزيد فقط أثناء اللعبة
  let undoState = null;
  const spare = { players: [] }; // يرجع المحذوف لو زدت العدد مرة أخرى

  const save = () => Store.save('game', state);
  function go(screen) {
    state.screen = screen;
    active = null;
    shown = 0;
    hideToast();
    save();
    render();
    scrollTo(0, 0);
  }
  function render() {
    document.body.dataset.screen = state.screen;
    ({ setup: renderSetup, board: renderBoard, results: renderResults })[state.screen]();
  }

  /* ---------- أجزاء مشتركة ---------- */
  const logo = t => `<h1 class="logo" data-t="${t}">${t}</h1>`;
  const themeBtn = '<button class="round" type="button" data-act="theme" aria-label="ألوان اللعبة"><svg aria-hidden="true"><use href="#wheelIcon"/></svg></button>';
  const typeTag = i => { const t = C.typeOf(state, i); return t === C.TYPES.single ? '' : `<span class="tag">${t.label}</span>`; };

  let toastTimer;
  function toast(text, undo) {
    const el = $('toast');
    el.textContent = text;
    if (undo) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'تراجع';
      b.onclick = () => { undo(); hideToast(); };
      el.append(b);
    }
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, undo ? 8000 : 3500);
  }
  function hideToast() { $('toast').classList.remove('show'); $('toast').textContent = ''; }

  /* ---------- الإعداد ---------- */
  function stepper(kind, label) {
    const [min, max] = C.LIMITS[kind], n = state[kind].length;
    return `<div class="head"><h2>${label}</h2><div class="step">
      <button type="button" data-act="count" data-kind="${kind}" data-by="-1" aria-label="تقليل ${label}"${n <= min ? ' disabled' : ''}>−</button>
      <input id="count-${kind}" data-count="${kind}" inputmode="numeric" value="${n}" aria-label="عدد ${label}" autocomplete="off">
      <button type="button" data-act="count" data-kind="${kind}" data-by="1" aria-label="زيادة ${label}"${n >= max ? ' disabled' : ''}>+</button>
    </div></div>`;
  }
  const removeBtn = (kind, i, name) => state[kind].length > C.LIMITS[kind][0]
    ? `<button type="button" class="x" data-act="remove" data-kind="${kind}" data-i="${i}" aria-label="حذف ${esc(name)}">×</button>` : '';

  function renderSetup() {
    app.innerHTML = `<div class="setup">
      <header class="hero">${themeBtn}
        <div class="ring" aria-hidden="true"><span class="card c1">7</span><span class="card c2">?</span><span class="card c3">0</span></div>
        ${logo('سكور بورد')}<p>الأقل نقاط يكسب</p>
      </header>
      <form id="setupForm">
        <section>${stepper('players', 'اللاعبين')}
          <ol class="plist">${state.players.map((p, i) => `<li>
            <i class="chip">${i + 1}</i>
            <input id="p-${p.id}" data-name="players" data-i="${i}" value="${esc(p.name)}" placeholder="لاعب ${i + 1}" maxlength="20" aria-label="اسم اللاعب ${i + 1}" autocomplete="off" enterkeyhint="next">
            ${removeBtn('players', i, C.playerName(state, i))}</li>`).join('')}</ol>
        </section>
        <button class="btn big" type="submit">ابدأ اللعبة</button>
      </form></div>`;
  }

  function setCount(kind, n) {
    const [min, max] = C.LIMITS[kind], list = state[kind];
    if (n > max) toast(`أقصى عدد لاعبين: ${max}`);
    n = Math.max(min, Math.min(max, Math.round(n) || list.length));
    while (list.length > n) spare[kind].push(list.pop());
    while (list.length < n) list.push(spare[kind].pop() || C.newPlayer());
    save();
    renderSetup();
  }

  /* ---------- لوحة النقاط ---------- */
  function renderBoard() {
    app.innerHTML = `<div class="board">
      <header class="bar">${logo('سكور بورد')}<span class="gameno">لعبة ${num(state.game)}</span>${themeBtn}</header>
      <div class="scroll"><table>
        <thead><tr><th class="corner">الراوند</th>${state.players.map((p, i) => `<th data-head="${i}" scope="col">
          <input id="hp-${p.id}" data-name="players" data-i="${i}" value="${esc(p.name)}" placeholder="لاعب ${i + 1}" maxlength="20" aria-label="اسم اللاعب ${i + 1}" autocomplete="off">
          <span class="wins"></span></th>`).join('')}</tr></thead>
        <tbody>${state.rounds.map((r, i) => `<tr><th class="rname" scope="row">
          <input id="hr-${r.id}" data-name="rounds" data-i="${i}" value="${esc(r.name)}" placeholder="${esc(C.defaultRoundName(state, i))}" maxlength="24" aria-label="اسم الراوند ${i + 1}" autocomplete="off">
          ${typeTag(i)}</th>
          ${state.players.map((p, j) => `<td><button type="button" class="cell" data-r="${i}" data-p="${j}"><span class="raw"></span><b></b></button></td>`).join('')}</tr>`).join('')}</tbody>
        <tfoot><tr><th class="corner" scope="row">المجموع</th>${state.players.map((p, i) =>
          `<td data-total="${i}"><span class="tot"><span class="cup"></span><b></b></span></td>`).join('')}</tr></tfoot>
      </table></div>
      <section class="pad" aria-label="لوحة الأرقام" hidden>
        <div class="who"><div id="padWho"></div><div id="padVal"></div>
          <button type="button" class="x" data-act="closePad" aria-label="إغلاق لوحة الأرقام">×</button></div>
        <div class="keys" dir="ltr">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '⌫'].map(k =>
          `<button type="button" data-key="${k}"${k === '⌫' ? ' aria-label="مسح رقم"' : ''}>${k}</button>`).join('')}
          <button type="button" class="next" data-key="next">التالي</button></div>
      </section>
      <footer class="actions" dir="ltr">
        <button class="btn" type="button" data-act="results"><span>Show Results</span><small dir="rtl"></small></button>
        <button class="btn pri" type="button" data-act="nextGame">Next Round</button>
        <button class="btn plain" type="button" data-act="reset">Reset Game</button>
      </footer></div>`;
    updateBoard();
  }

  function rawHtml(r, p) {
    const vals = C.entry(state, r, p), on = active && active.r === r && active.p === p;
    if (!on && vals.every(v => v === null)) return '';
    const parts = vals.map((v, i) => {
      const cur = on && active.slot === i;
      return `<i${cur ? ' class="on"' : ''} data-slot="${i}">${cur ? draft || '\u00a0' : v ?? '_'}</i>`;
    });
    return num(parts.join(' + ') + (C.typeOf(state, r).mark ? ` <u>${C.typeOf(state, r).mark}</u>` : ''));
  }
  // الراوند العادي يعرض رقمًا واحدًا؛ الدبل والرقمين يعرضان ما كُتب صغيرًا والناتج كبيرًا
  const hasDetail = r => !!C.typeOf(state, r).mark || C.typeOf(state, r).inputs > 1;
  const winsText = n => (n === 0 ? 'لم يكسب بعد' : n === 1 ? 'كسب مرة' : n === 2 ? 'كسب مرتين' : n <= 10 ? `كسب ${n} مرات` : `كسب ${n} مرة`);

  function setText(el, text) {
    if (el.textContent === text) return;
    const had = el.textContent;
    el.textContent = text;
    if (had) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  }

  /* يحدث الأرقام في مكانها بدون إعادة رسم الجدول */
  function updateBoard() {
    if (!active) shown = Math.max(shown, C.openRounds(state));
    const lead = C.leaders(state), totals = C.totals(state), wins = C.winCounts(state);
    app.querySelectorAll('[data-head] .wins').forEach((el, p) => {
      setText(el, `فوز ${wins[p]}`);
      el.title = winsText(wins[p]);
    });
    app.querySelectorAll('[data-total]').forEach((td, p) => {
      td.classList.toggle('lead', lead.includes(p));
      setText(td.querySelector('.cup'), lead.includes(p) ? '🏆' : '');
      setText(td.querySelector('b'), String(totals[p] ?? 0));
    });
    app.querySelectorAll('tbody tr').forEach((tr, r) => { tr.hidden = r >= shown; });
    app.querySelectorAll('.cell').forEach(b => {
      const r = +b.dataset.r, p = +b.dataset.p;
      const points = C.cellPoints(state, r, p), detail = hasDetail(r);
      const on = !!active && active.r === r && active.p === p;
      b.classList.toggle('on', on);
      const raw = b.querySelector('.raw');
      raw.hidden = !detail;
      raw.innerHTML = detail ? rawHtml(r, p) : '';
      setText(b.querySelector('b'), on && !detail ? draft || '\u00a0' : points === null ? '–' : String(points));
      b.setAttribute('aria-label', `${C.playerName(state, p)}، ${C.roundName(state, r)}، ${points === null ? 'فارغة'
        : (detail ? `سجل ${C.entry(state, r, p).filter(v => v !== null).join(' و ')}، ` : '') + `نقاط الراوند ${points}`}`);
    });
    const left = C.missing(state).length, btn = app.querySelector('[data-act=results]');
    btn.classList.toggle('locked', left > 0);
    btn.querySelector('small').textContent = left ? `راوند ${C.missing(state)[0].r + 1} من ${state.rounds.length}` : 'النتائج جاهزة';

    const pad = app.querySelector('.pad');
    pad.hidden = !active;
    app.querySelector('.board').classList.toggle('typing', !!active);
    if (active) {
      $('padWho').innerHTML = `<b>${esc(C.playerName(state, active.p))}</b> ${esc(C.roundName(state, active.r))}`;
      $('padVal').innerHTML = rawHtml(active.r, active.p);
    }
  }

  function openCell(r, p, slot = 0) {
    shown = Math.max(shown, C.openRounds(state), r + 1);
    active = { r, p, slot };
    draft = String(C.entry(state, r, p)[slot] ?? '');
    fresh = true;
    updateBoard();
    const b = app.querySelector(`.cell[data-r="${r}"][data-p="${p}"]`);
    b.focus({ preventScroll: true });
    b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function closePad() { active = null; updateBoard(); }

  function write(text) {
    draft = text;
    fresh = false;
    C.setEntry(state, active.r, active.p, active.slot, /\d/.test(text) ? Number(text) : null);
    save();
    updateBoard();
  }
  function press(k) {
    if (!active) return;
    if (k === 'next') return moveNext();
    if (k === '⌫') return write(fresh ? '' : draft.slice(0, -1));
    const base = fresh ? '' : draft;
    if (base.length >= 5) return;
    write((base + k).replace(/^0+(?=\d)/, ''));
  }
  function moveNext() {
    let { r, p, slot } = active;
    if (++slot < C.typeOf(state, r).inputs) return openCell(r, p, slot);
    if (++p < state.players.length) return openCell(r, p);
    if (++r < C.openRounds(state)) return openCell(r, 0);
    const m = C.missing(state)[0];
    if (m) return openCell(m.r, m.p, m.slot);
    closePad();
    toast('كل الراوندات اكتملت. اضغط Show Results.');
  }

  function startNextGame() {
    undoState = structuredClone(state);
    const counted = !C.missing(state).length;
    state = C.nextGame(state);
    go('board');
    toast(counted ? 'بدأت لعبة جديدة بنفس اللاعبين.' : 'بدأت لعبة جديدة. اللعبة السابقة لم تكتمل، فلم يُحسب فيها فوز.', () => { state = undoState; go(state.screen); });
  }
  function showResults() {
    const m = C.missing(state);
    if (!m.length) return go('results');
    openCell(m[0].r, m[0].p, m[0].slot);
    toast(`لسه فيه خانات فارغة: ${m.length}. كمّلها عشان تظهر النتائج.`);
  }

  /* ---------- النتائج ---------- */
  const MEDALS = ['🥇', '🥈', '🥉'], PLACES = ['المركز الأول', 'المركز الثاني', 'المركز الثالث'];
  const names = g => g.players.map(p => `<span>${esc(C.playerName(state, p))}</span>`).join('');

  function renderResults() {
    const { podium, rest, last } = C.results(state);
    const [first, ...others] = podium;
    const confetti = Array.from({ length: 36 }, (_, i) =>
      `<i style="left:${(i * 37) % 100}%;--c:var(--${['acc', 'pri', 'acc2', 'ink'][i % 4]});--d:${(i % 9) * .22}s;--r:${(i * 97) % 360}deg"></i>`).join('');
    app.innerHTML = `<div class="results"><div class="confetti" aria-hidden="true">${confetti}</div>
      <header class="bar">${logo('النتائج')}<span class="gameno">لعبة ${num(state.game)}</span>${themeBtn}</header>
      <section class="winner"><div class="halo" aria-hidden="true"></div>
        <div class="wcard"><span class="medal">${MEDALS[0]}</span><p>${PLACES[0]}${first.players.length > 1 ? ' (تعادل)' : ''}</p>
          <h2 class="names">${names(first)}</h2><b>${num(first.score)}</b><small>نقطة</small></div>
        <div class="hands" aria-hidden="true"><svg><use href="#hand"/></svg><svg><use href="#hand"/></svg></div>
      </section>
      ${others.length ? `<section class="podium">${others.map((g, i) => `<div class="place p${i + 2}"><span class="medal">${MEDALS[i + 1]}</span>
        <p>${PLACES[i + 1]}</p><h3 class="names">${names(g)}</h3><b>${num(g.score)}</b></div>`).join('')}</section>` : ''}
      ${rest.length ? `<ol class="rest">${rest.map(g => `<li><span>${num(g.rank)}</span><div class="names">${names(g)}</div><b>${num(g.score)}</b></li>`).join('')}</ol>` : ''}
      ${last ? `<section class="last"><svg aria-hidden="true"><use href="#spoon"/></svg><div><p>المركز الأخير</p>
        <h3>صاحب المعلقة الخشب</h3><div class="names">${names(last)}</div></div><b>${num(last.score)}</b></section>`
        : '<p class="alltie">كله متعادل. المعلقة الخشب فضلت في الدرج المرة دي.</p>'}
      <section class="tally"><h2>مرات الفوز</h2><ul>${C.winCounts(state).map((n, p) =>
        `<li><span>${esc(C.playerName(state, p))}</span><b>${num(n)}</b></li>`).join('')}</ul></section>
      <footer class="actions" dir="ltr">
        <button class="btn" type="button" data-act="nextGame">Next Round</button>
        <button class="btn pri" type="button" data-act="back" dir="rtl">تعديل النقاط</button>
        <button class="btn plain" type="button" data-act="reset">Reset Game</button>
      </footer></div>`;
  }

  /* ---------- الأحداث ---------- */
  const actions = {
    count: d => setCount(d.kind, state[d.kind].length + +d.by),
    remove: d => { state[d.kind].splice(+d.i, 1); save(); renderSetup(); },
    closePad, results: showResults, nextGame: startNextGame,
    back: () => go('board'),
    reset: () => $('resetDialog').showModal(),
    theme: () => $('openTheme').click(),
  };

  app.addEventListener('click', e => {
    const key = e.target.closest('[data-key]');
    if (key) return press(key.dataset.key);
    const act = e.target.closest('[data-act]');
    if (act) return actions[act.dataset.act](act.dataset);
    const cell = e.target.closest('.cell');
    if (cell) return openCell(+cell.dataset.r, +cell.dataset.p, +(e.target.closest('[data-slot]')?.dataset.slot ?? 0));
    const slot = e.target.closest('#padVal [data-slot]');
    if (slot) openCell(active.r, active.p, +slot.dataset.slot);
  });
  // الضغط على لوحة الأرقام لا يسحب التركيز من الخانة
  app.addEventListener('pointerdown', e => { if (e.target.closest('.keys')) e.preventDefault(); });

  app.addEventListener('input', e => {
    const d = e.target.dataset;
    if (d.name) { state[d.name][+d.i].name = e.target.value; save(); }
  });
  app.addEventListener('change', e => {
    const d = e.target.dataset;
    if (d.count) return setCount(d.count, parseInt(latin(e.target.value), 10));
  });
  app.addEventListener('focusin', e => {
    if (e.target.matches('.board input') && active) closePad();
  });
  app.addEventListener('submit', e => {
    e.preventDefault();
    go('board');
    openCell(0, 0);
  });

  const latin = t => t.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  document.addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
    // Enter في خانة اسم ينقل للاسم التالي بدل بدء اللعبة
    if (e.key === 'Enter' && e.target.matches?.('#app input')) {
      e.preventDefault();
      if (e.target.dataset.count) return e.target.blur();
      const all = [...app.querySelectorAll(`input[data-name="${e.target.dataset.name}"]`)];
      const nextInput = all[all.indexOf(e.target) + 1];
      return nextInput ? nextInput.focus() : e.target.blur();
    }
    if (!active || e.target.matches?.('input')) return;
    const k = latin(e.key), onButton = e.target.closest?.('button:not(.cell)');
    const { r, p } = active, P = state.players.length, R = shown;
    const run = /^\d$/.test(k) ? () => press(k)
      : k === 'Backspace' || k === 'Delete' ? () => press('⌫')
      : k === 'Enter' && !onButton ? moveNext
      : k === 'Escape' ? closePad
      : k === 'ArrowLeft' ? () => openCell(r, Math.min(P - 1, p + 1))
      : k === 'ArrowRight' ? () => openCell(r, Math.max(0, p - 1))
      : k === 'ArrowDown' ? () => openCell(Math.min(R - 1, r + 1), p)
      : k === 'ArrowUp' ? () => openCell(Math.max(0, r - 1), p) : null;
    if (run) { e.preventDefault(); run(); }
  });

  $('resetNo').onclick = () => $('resetDialog').close();
  $('resetYes').onclick = () => {
    $('resetDialog').close();
    spare.players = [];
    state = C.newState();
    go('setup');
  };

  /* ---------- التشغيل ---------- */
  const opener = Object.assign(document.createElement('button'), { id: 'openTheme', hidden: true });
  opener.dataset.openTheme = '';
  document.body.append(opener);
  Theme.init();

  const hot = window.claude?.hot;
  const start = d => {
    state = C.restore(Store.load('game')) || C.restore(d) || C.newState();
    render();
  };
  hot?.snapshot?.(() => state);
  hot?.ready ? hot.ready(start) : start(hot?.data);
}

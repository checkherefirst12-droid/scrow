/* ألوان الواجهة وعجلة الألوان. ثلاثة ألوان يختارها المستخدم، والباقي يُحسب منها. */
window.Theme = (() => {
  const DEFAULT = { bg: '#2b0836', pri: '#d3137f', acc: '#ffd23f' };
  const PRESETS = [
    DEFAULT,
    { bg: '#0b2347', pri: '#1f7ae0', acc: '#ffc93c' },
    { bg: '#06352f', pri: '#0d9276', acc: '#ffe066' },
    { bg: '#3d0a12', pri: '#d92b3a', acc: '#ffb84d' },
    { bg: '#fff1f8', pri: '#c2126f', acc: '#8a2be2' },
  ];
  const isHex = x => /^#[0-9a-f]{6}$/i.test(x);
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const hex = c => '#' + c.map(x => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
  const lum = h => {
    const [r, g, b] = rgb(h).map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const DARK = '#1f0529';
  const inkFor = c => (contrast('#ffffff', c) >= Math.min(4.5, contrast(DARK, c)) ? '#ffffff' : DARK);

  function toHsv(h) {
    const [r, g, b] = rgb(h).map(v => v / 255), max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    let k = 0;
    if (d) k = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: k * 60, s: max ? d / max : 0, v: max };
  }
  function fromHsv({ h, s, v }) {
    const f = n => { const k = (n + h / 60) % 6; return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); };
    return hex([f(5), f(3), f(1)]);
  }

  function apply(el, t) {
    const a = toHsv(t.acc);
    const acc2 = fromHsv({ h: (a.h + 338) % 360, s: Math.min(1, a.s + 0.05), v: a.v });
    const ink = inkFor(mix(t.bg, t.pri, 0.25));
    const vars = {
      bg: t.bg, pri: t.pri, acc: t.acc, acc2, ink,
      soft: mix(ink, t.bg, 0.2), panel: mix(t.bg, t.pri, 0.18), cell: mix(t.bg, ink, 0.09),
      glow: mix(t.bg, t.pri, 0.5), depth: mix(mix(t.bg, '#7b3cff', 0.55), t.pri, 0.15),
      'pri-d': mix(t.pri, '#000000', 0.45), 'acc-d': mix(acc2, '#5a1500', 0.45),
      'on-pri': inkFor(t.pri), 'on-acc': inkFor(mix(t.acc, acc2, 0.5)),
    };
    for (const k in vars) el.style.setProperty('--' + k, vars[k]);
  }

  let current = DEFAULT;
  const valid = t => t && ['bg', 'pri', 'acc'].every(k => isHex(t[k]));

  function init() {
    const saved = Store.load('theme');
    if (valid(saved)) current = saved;
    apply(document.documentElement, current);
    setupPicker();
  }

  function setupPicker() {
    const $ = id => document.getElementById(id);
    const dlg = $('themeDialog'), wheel = $('wheel'), dot = $('wheelDot'), light = $('light'), code = $('hex');
    let draft, part, hsv;

    const targets = dlg.querySelectorAll('[data-part]');
    function show(fromHex) {
      draft[part] = fromHsv(hsv);
      const ang = hsv.h * Math.PI / 180, R = hsv.s * 50;
      dot.style.left = 50 + Math.sin(ang) * R + '%';
      dot.style.top = 50 - Math.cos(ang) * R + '%';
      dot.style.background = draft[part];
      $('wheelShade').style.opacity = 1 - hsv.v;
      light.value = Math.round(hsv.v * 100);
      if (!fromHex) code.value = draft[part];
      code.removeAttribute('aria-invalid');
      targets.forEach(b => {
        b.setAttribute('aria-pressed', b.dataset.part === part);
        b.querySelector('i').style.background = draft[b.dataset.part];
      });
      wheel.setAttribute('aria-valuenow', Math.round(hsv.h));
      apply($('preview'), draft);
      $('themeWarn').textContent = contrast(draft.acc, draft.bg) < 3
        ? 'لون العناوين قريب من لون الخلفية، وقد لا تكون واضحة.' : '';
    }
    function pick(p) { part = p; hsv = toHsv(draft[p]); show(); }
    function load(t) { draft = { ...t }; pick(part); }

    function fromPointer(e) {
      const b = wheel.getBoundingClientRect();
      const x = (e.clientX - b.left) / b.width * 2 - 1, y = (e.clientY - b.top) / b.height * 2 - 1;
      hsv.h = (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360;
      hsv.s = Math.min(1, Math.hypot(x, y));
      if (hsv.v < 0.05) hsv.v = 1;
      show();
    }
    wheel.addEventListener('pointerdown', e => { wheel.setPointerCapture(e.pointerId); fromPointer(e); });
    wheel.addEventListener('pointermove', e => { if (wheel.hasPointerCapture(e.pointerId)) fromPointer(e); });
    wheel.addEventListener('keydown', e => {
      const step = { ArrowRight: [4, 0], ArrowLeft: [-4, 0], ArrowUp: [0, .04], ArrowDown: [0, -.04] }[e.key];
      if (!step) return;
      e.preventDefault();
      hsv.h = (hsv.h + step[0] + 360) % 360;
      hsv.s = Math.max(0, Math.min(1, hsv.s + step[1]));
      show();
    });
    light.addEventListener('input', () => { hsv.v = light.value / 100; show(); });
    code.addEventListener('input', () => {
      const v = '#' + code.value.trim().replace(/^#/, '');
      if (isHex(v)) { hsv = toHsv(v); show(true); } else code.setAttribute('aria-invalid', 'true');
    });
    targets.forEach(b => b.addEventListener('click', () => pick(b.dataset.part)));
    $('presets').innerHTML = PRESETS.map((t, i) =>
      `<button type="button" data-preset="${i}" aria-label="مجموعة ألوان ${i + 1}" style="background:linear-gradient(135deg,${t.bg} 40%,${t.pri} 40% 70%,${t.acc} 70%)"></button>`).join('');
    $('presets').addEventListener('click', e => {
      const b = e.target.closest('[data-preset]');
      if (b) load(PRESETS[b.dataset.preset]);
    });
    $('themeApply').addEventListener('click', () => {
      current = { ...draft };
      apply(document.documentElement, current);
      Store.save('theme', current);
      dlg.close();
    });
    $('themeCancel').addEventListener('click', () => dlg.close());
    document.querySelectorAll('[data-open-theme]').forEach(b => b.addEventListener('click', () => {
      part = 'bg'; load(current); dlg.showModal();
    }));
  }

  return { init, contrast, toHsv, fromHsv };
})();

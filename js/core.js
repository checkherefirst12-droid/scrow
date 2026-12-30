/* قواعد اللعبة والحسابات فقط: لا يوجد هنا أي تعامل مع الشاشة. */
window.Core = (() => {
  /* لإضافة طريقة تسجيل جديدة: أضف سطرًا هنا، ثم اربطها برقم الراوند في DEFAULT_TYPE_BY_POSITION.
     inputs = عدد الأرقام في الخانة، points = كيف تتحول الأرقام المدخلة إلى نقاط. */
  const TYPES = {
    single: { label: 'رقم واحد', inputs: 1, points: v => sum(v) },
    double: { label: 'دبل ×2', inputs: 1, points: v => sum(v) * 2, mark: '×2' },
    pair: { label: 'رقمين', inputs: 2, points: v => sum(v) },
  };
  const LAST_ROUND_NAME = 'عمايني';
  const DEFAULT_TYPE_BY_POSITION = { 3: 'double' }; // الراوند الرابع
  const ORDINALS = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];
  const ROUNDS = 5; // عدد راوندات اللعبة الواحدة
  const LIMITS = { players: [2, 6] };

  const sum = v => v.reduce((a, b) => a + b, 0);
  const isNum = x => typeof x === 'number' && Number.isFinite(x);
  const isScore = x => isNum(x) && x >= 0; // أقل رقم يُدخل هو 0
  let seq = 0;
  const uid = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);

  const newPlayer = () => ({ id: uid(), name: '' });
  const newRound = () => ({ id: uid(), name: '', type: null }); // فارغ = الافتراضي حسب الترتيب

  function fiveRounds(list) {
    const out = list.slice(0, ROUNDS);
    while (out.length < ROUNDS) out.push(newRound());
    return out;
  }

  function newState(players = 4, rounds = ROUNDS) {
    const s = { v: 1, screen: 'setup', game: 1, players: [], rounds: [], scores: {}, wins: {} };
    while (s.players.length < players) s.players.push(newPlayer());
    while (s.rounds.length < rounds) s.rounds.push(newRound());
    return s;
  }

  const playerName = (s, i) => s.players[i].name.trim() || `لاعب ${i + 1}`;
  const defaultRoundName = (s, i) =>
    i === s.rounds.length - 1 ? LAST_ROUND_NAME : ORDINALS[i] || `راوند ${i + 1}`;
  const roundName = (s, i) => s.rounds[i].name.trim() || defaultRoundName(s, i);
  const typeKey = (s, i) => {
    const t = s.rounds[i].type;
    return TYPES[t] ? t : DEFAULT_TYPE_BY_POSITION[i] || 'single';
  };
  const typeOf = (s, i) => TYPES[typeKey(s, i)];

  /* الأرقام المدخلة في خانة، بطول ثابت حسب نوع الراوند؛ null = فارغ */
  function entry(s, r, p) {
    const saved = s.scores[s.rounds[r].id]?.[s.players[p].id] || [];
    return Array.from({ length: typeOf(s, r).inputs }, (_, i) => (isScore(saved[i]) ? saved[i] : null));
  }
  function setEntry(s, r, p, slot, value) {
    const row = (s.scores[s.rounds[r].id] ||= {});
    const cell = (row[s.players[p].id] ||= []);
    while (cell.length < slot) cell.push(null);
    cell[slot] = isScore(value) ? value : null;
  }
  /* نقاط الخانة، أو null لو فارغة تمامًا */
  function cellPoints(s, r, p) {
    const filled = entry(s, r, p).filter(isNum);
    return filled.length ? typeOf(s, r).points(filled) : null;
  }
  /* المجموع حتى راوند معين (كل الراوندات افتراضيًا)، أو null لو لم يُسجل شيء */
  function total(s, p, upTo = s.rounds.length - 1) {
    let t = null;
    for (let r = 0; r <= upTo; r++) {
      const v = cellPoints(s, r, p);
      if (v !== null) t = (t ?? 0) + v;
    }
    return t;
  }
  const totals = s => s.players.map((_, p) => total(s, p));

  /* الأقل هو الفائز. يعيد أكثر من لاعب عند التعادل فقط. */
  function leaders(s) {
    const t = totals(s), known = t.filter(isNum);
    if (!known.length) return [];
    const min = Math.min(...known);
    return t.flatMap((x, i) => (x === min ? [i] : []));
  }
  function missing(s) {
    const out = [];
    s.rounds.forEach((_, r) => s.players.forEach((_, p) => {
      const slot = entry(s, r, p).indexOf(null);
      if (slot >= 0) out.push({ r, p, slot });
    }));
    return out;
  }
  /* عدد الراوندات الظاهرة: كل ما اكتمل والراوند الذي عليه الدور */
  function openRounds(s) {
    const R = s.rounds.length;
    const gaps = missing(s);
    let last = -1;
    s.rounds.forEach((_, r) => { if (s.players.some((_, p) => cellPoints(s, r, p) !== null)) last = r; });
    return Math.min(R, Math.max(gaps.length ? gaps[0].r : R, last) + 1);
  }
  /* مرات فوز كل لاعب: الألعاب السابقة، ومعها الحالية لو اكتملت.
     الحالية تُحسب من النقاط مباشرة، فأي تعديل يصحح العدد تلقائيًا. */
  function winCounts(s) {
    const now = missing(s).length ? [] : leaders(s);
    return s.players.map((pl, p) => (s.wins[pl.id] || 0) + (now.includes(p) ? 1 : 0));
  }
  /* مجموعات مرتبة تصاعديًا؛ المتعادلون في نفس المركز */
  function ranking(s) {
    const t = totals(s).map(x => x ?? 0);
    return [...new Set(t)].sort((a, b) => a - b).map((score, i) => ({
      rank: i + 1, score, players: t.flatMap((x, p) => (x === score ? [p] : [])),
    }));
  }
  /* الأخير يأخذ اللقب الساخر بدل الميدالية */
  function results(s) {
    const g = ranking(s);
    const last = g.length > 1 ? g.pop() : null;
    return { podium: g.slice(0, 3), rest: g.slice(3), last };
  }
  const hasScores = s => totals(s).some(isNum);

  function nextGame(s) {
    const counts = winCounts(s);
    const wins = Object.fromEntries(s.players.map((pl, p) => [pl.id, counts[p]]));
    return { ...s, rounds: fiveRounds(s.rounds), wins, scores: {}, game: s.game + 1, screen: 'board' };
  }

  /* يتأكد أن البيانات المحفوظة سليمة قبل استخدامها */
  function restore(d) {
    if (!d || d.v !== 1 || !Array.isArray(d.players) || !Array.isArray(d.rounds)) return null;
    if (d.players.length < LIMITS.players[0] || !d.rounds.length) return null;
    const ok = x => x && typeof x.id === 'string' && typeof x.name === 'string';
    if (!d.players.every(ok) || !d.rounds.every(ok)) return null;
    const s = { ...d, scores: d.scores && typeof d.scores === 'object' ? d.scores : {}, game: d.game || 1,
      wins: d.wins && typeof d.wins === 'object' ? d.wins : {} };
    // نوع الراوند ثابت حسب ترتيبه؛ وأي عدد محفوظ من نسخة قديمة يُضبط على 5 لو لم تبدأ لعبة به
    s.rounds = d.rounds.map(r => ({ ...r, type: null }));
    if (s.screen === 'setup' || !hasScores(s)) s.rounds = fiveRounds(s.rounds);
    if (!['setup', 'board', 'results'].includes(s.screen)) s.screen = 'setup';
    if (s.screen === 'results' && missing(s).length) s.screen = 'board';
    return s;
  }

  return {
    TYPES, LIMITS, newState, newPlayer, newRound, playerName, roundName, defaultRoundName, typeKey, typeOf,
    entry, setEntry, cellPoints, total, totals, leaders, missing, ranking, results, openRounds, winCounts, hasScores, nextGame, restore,
  };
})();

/* الحفظ على نفس الجهاز. لو المتصفح منع التخزين يستمر التطبيق في العمل بدونه. */
window.Store = {
  load(key) {
    try { return JSON.parse(localStorage.getItem('scoreboard.' + key)); } catch { return null; }
  },
  save(key, value) {
    try { localStorage.setItem('scoreboard.' + key, JSON.stringify(value)); return true; } catch { return false; }
  },
};

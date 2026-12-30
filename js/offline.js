/* تشغيل التطبيق من غير نت. لا يعمل داخل إطار أو من ملف محلي، والتطبيق يكمل عادي بدونه. */
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && self === top) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.storage?.persist?.().catch(() => {}); // يطلب من المتصفح ألا يحذف البيانات تلقائيًا
}

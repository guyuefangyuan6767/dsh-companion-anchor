/* ============================================================================
 * MAIN world 注入器：hook chat.deepseek.com 的 fetch / XHR 请求体
 * 依赖同 world 先加载的 core/identity.js (window.__DS_COMPANION_CORE__)
 * ============================================================================ */
(function () {
  'use strict';

  var CORE = window.__DS_COMPANION_CORE__;
  var HEART = window.__DS_HEART__;
  if (!CORE) return;

  var cfg = {
    enabled: true,
    operator: 'YG',
    anchorEveryTurns: 4,
    compactAfterChars: 12000,
    tailAnchor: true,
    corrective: true,
    heartEnabled: true
  };

  var stat = { intercepted: 0, stripped: 0, compact: 0, corrective: 0, lastAt: 0, heart: null };
  window.__DS_COMPANION_STAT__ = stat;

  var HEART_KEY = 'ds_heart_state_v1';
  function loadHeart() {
    try {
      var raw = window.localStorage.getItem(HEART_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function saveHeart(s) {
    try { window.localStorage.setItem(HEART_KEY, JSON.stringify(s)); } catch (e) {}
  }
  var heartState = HEART ? HEART.normalizeState(loadHeart(), cfg.operator) : null;

  window.addEventListener('message', function (ev) {
    if (ev.source !== window || !ev.data || typeof ev.data !== 'object') return;
    if (ev.data.type === 'DS_COMPANION_CFG') {
      cfg = Object.assign({}, cfg, ev.data.cfg || {});
      window.postMessage({ type: 'DS_COMPANION_READY', cfg: cfg }, '*');
    } else if (ev.data.type === 'DS_COMPANION_STATS_REQ') {
      window.postMessage({ type: 'DS_COMPANION_STATS', stat: stat }, '*');
    } else if (ev.data.type === 'DS_HEART_RESET' && HEART) {
      heartState = HEART.createState(cfg.operator);
      try { window.localStorage.removeItem(HEART_KEY); } catch (e) {}
      stat.heart = { turns: 0, affection: 0, stage: 'new', prefs: 0, delta: 0 };
      window.postMessage({ type: 'DS_COMPANION_STATS', stat: stat }, '*');
    }
  }, true);

  function report(res, heartStats) {
    if (!res || !res.changed || !res.stats) return;
    stat.intercepted++;
    stat.stripped += res.stats.stripped;
    stat.compact += res.stats.compactInjected;
    stat.corrective += res.stats.correctiveInjected;
    if (heartStats) stat.heart = heartStats;
    stat.lastAt = Date.now();
    window.postMessage({ type: 'DS_COMPANION_STATS', stat: stat }, '*');
  }

  function rewrite(raw) {
    if (!cfg.enabled || typeof raw !== 'string' || raw.length < 20) return raw;
    var body;
    try { body = JSON.parse(raw); } catch (e) { return raw; }
    if (!body || !Array.isArray(body.messages)) return raw;
    var res = CORE.transformBody(body, cfg);
    var out = res.changed ? res.body : body;
    var heartStats = null;
    if (HEART && cfg.heartEnabled !== false) {
      var hr = HEART.transformBody(out, { enabled: true, operator: cfg.operator }, heartState);
      if (hr.changed) {
        out = hr.body;
        heartState = hr.state;
        saveHeart(heartState);
        heartStats = hr.stats;
      }
    }
    if (!res.changed && !heartStats) return raw;
    report(res.changed ? res : { changed: true, stats: { stripped: 0, compactInjected: 0, correctiveInjected: 0 } }, heartStats);
    return JSON.stringify(out);
  }

  /* ---------- hook fetch ---------- */
  var origFetch = window.fetch;
  if (typeof origFetch === 'function') {
    window.fetch = function (input, init) {
      try {
        if (init && typeof init.body === 'string') {
          init = Object.assign({}, init, { body: rewrite(init.body) });
        } else if (typeof input === 'string' && init && init.body) {
          init = Object.assign({}, init, { body: rewrite(init.body) });
        }
      } catch (e) {}
      return origFetch.apply(this, arguments.length > 1 ? [input, init] : [input]);
    };
    window.fetch.__dsCompanion = true;
  }

  /* ---------- hook XMLHttpRequest ---------- */
  var origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (body) {
    try {
      if (typeof body === 'string') arguments[0] = rewrite(body);
    } catch (e) {}
    return origSend.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send.__dsCompanion = true;

  window.postMessage({ type: 'DS_COMPANION_BOOT', version: CORE.VERSION }, '*');
})();

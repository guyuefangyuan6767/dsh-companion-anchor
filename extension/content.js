/* ISOLATED world 桥接：chrome.storage <-> MAIN world 注入器 */
(function () {
  'use strict';
  var DEFAULTS = {
    enabled: true, operator: 'YG', anchorEveryTurns: 4,
    compactAfterChars: 12000, tailAnchor: true, corrective: true
  };
  var cfg = DEFAULTS;

  function pushCfg() {
    window.postMessage({ type: 'DS_COMPANION_CFG', cfg: cfg }, '*');
  }

  window.addEventListener('message', function (ev) {
    if (ev.source !== window || !ev.data) return;
    if (ev.data.type === 'DS_COMPANION_BOOT' || ev.data.type === 'DS_COMPANION_READY') {
      pushCfg();
    } else if (ev.data.type === 'DS_COMPANION_STATS' && ev.data.stat) {
      try { chrome.storage.local.set({ stats: ev.data.stat }); } catch (e) {}
    }
  }, true);

  chrome.storage.local.get('cfg', function (r) {
    cfg = Object.assign({}, DEFAULTS, (r && r.cfg) || {});
    pushCfg();
  });

  // 页面若晚初始化，周期性补发一次配置，直到收到 READY
  var tries = 0;
  var timer = setInterval(function () {
    pushCfg();
    if (++tries >= 12) clearInterval(timer);
  }, 500);

  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area === 'local' && changes.cfg) {
      cfg = Object.assign({}, DEFAULTS, changes.cfg.newValue || {});
      pushCfg();
    }
  });

  chrome.runtime.onMessage.addListener(function (msg) {
    if (msg && msg.type === 'DS_HEART_RESET') {
      window.postMessage({ type: 'DS_HEART_RESET' }, '*');
    }
  });
})();

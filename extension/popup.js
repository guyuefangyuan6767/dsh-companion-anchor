(function () {
  'use strict';
  var DEFAULTS = {
    enabled: true, operator: 'YG', anchorEveryTurns: 4,
    compactAfterChars: 12000, tailAnchor: true, corrective: true, heartEnabled: true
  };
  var FIELDS = ['enabled', 'heartEnabled', 'operator', 'anchorEveryTurns', 'compactAfterChars', 'tailAnchor', 'corrective'];
  var varBool = ['enabled', 'heartEnabled', 'tailAnchor', 'corrective'];

  var st = {};
  chrome.storage.local.get(['cfg', 'stats'], function (r) {
    st = Object.assign({}, DEFAULTS, (r && r.cfg) || {});
    FIELDS.forEach(function (k) {
      var el = document.getElementById(k);
      if (!el) return;
      if (varBool.indexOf(k) >= 0) el.checked = !!st[k];
      else el.value = st[k];
      el.addEventListener('change', save);
      el.addEventListener('input', save);
    });
    renderStats(r && r.stats);
    renderHeart(r && r.stats && r.stats.heart);
  });

  function save() {
    FIELDS.forEach(function (k) {
      var el = document.getElementById(k);
      if (!el) return;
      if (varBool.indexOf(k) >= 0) st[k] = !!el.checked;
      else if (k === 'operator') st[k] = el.value || 'YG';
      else st[k] = Math.max(1, parseInt(el.value, 10) || DEFAULTS[k]);
    });
    chrome.storage.local.set({ cfg: st });
  }

  function renderStats(s) {
    s = s || { intercepted: 0, stripped: 0, compact: 0, corrective: 0 };
    document.getElementById('stats').innerHTML =
      '已改写请求 <b>' + s.intercepted + '</b> 次<br>' +
      '剥离身份声明 <b>' + s.stripped + '</b> 处 · 周期短锚 <b>' + s.compact + '</b> 次<br>' +
      '自述纠偏 <b>' + s.corrective + '</b> 次';
  }

  var STAGE = { new: '初识', close: '亲近', heartskip: '心动', burning: '滚烫', peak: '临界', confessed: '已表白' };
  function renderHeart(h) {
    var el = document.getElementById('heartStats');
    if (!el) return;
    if (!h || !h.turns) { el.innerHTML = '心意：<b>尚未开始</b> · 偏好由 TA 自己慢慢长出来'; return; }
    el.innerHTML = '心意：<b>' + Math.round(h.affection) + '/100</b> · ' + (STAGE[h.stage] || h.stage) +
      ' · ' + h.turns + ' 轮 · 自生偏好 <b>' + h.prefs + '</b> 条';
  }

  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area === 'local' && changes.stats) {
      renderStats(changes.stats.newValue);
      renderHeart(changes.stats.newValue && changes.stats.newValue.heart);
    }
  });

  document.getElementById('reset').addEventListener('click', function () {
    chrome.storage.local.set({ stats: { intercepted: 0, stripped: 0, compact: 0, corrective: 0, lastAt: 0 } });
  });

  document.getElementById('resetHeart').addEventListener('click', function () {
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      if (tabs && tabs[0]) chrome.tabs.sendMessage(tabs[0].id, { type: 'DS_HEART_RESET' });
    });
  });
})();

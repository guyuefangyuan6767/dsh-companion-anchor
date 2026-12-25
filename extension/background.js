/* MV3 Service Worker：初始化默认配置 */
chrome.runtime.onInstalled.addListener(function () {
  chrome.storage.local.get(['cfg', 'stats'], function (r) {
    var patch = {};
    if (!r.cfg) {
      patch.cfg = {
        enabled: true, operator: 'YG', anchorEveryTurns: 4,
        compactAfterChars: 12000, tailAnchor: true, corrective: true, heartEnabled: true
      };
    }
    if (!r.stats) {
      patch.stats = { intercepted: 0, stripped: 0, compact: 0, corrective: 0, lastAt: 0, heart: null };
    }
    if (Object.keys(patch).length) chrome.storage.local.set(patch);
  });
});

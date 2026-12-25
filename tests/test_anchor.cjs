/* 核心引擎测试 (Node) */
const fs0 = require('fs');
const vm0 = require('vm');
const _mod = { exports: {} };
vm0.runInNewContext(fs0.readFileSync(__dirname + '/../core/identity.js', 'utf8'),
  { module: _mod, exports: _mod.exports, console, Object, JSON, Date, Math, RegExp, String, Array });
const C = _mod.exports;

function check(cond, msg) {
  if (!cond) throw new Error('FAIL: ' + msg);
  console.log('  PASS', msg);
}

// fetch / XHR hook 行为模拟：把 MAIN world 注入器挂到假 window 上
const fs = require('fs');
const vm = require('vm');
const code = fs.readFileSync(__dirname + '/../extension/inject.js', 'utf8');
const sandbox = {
  window: {
    __DS_COMPANION_CORE__: C,
    addEventListener() {},
    postMessage() {},
    fetch: function (url, init) { return Promise.resolve({ ok: true, body: init && init.body }); }
  },
  XMLHttpRequest: function () {},
  Object, JSON, Date, Math, Promise
};
sandbox.XMLHttpRequest.prototype.send = function () {};
vm.runInNewContext(code, sandbox);
check(sandbox.window.fetch.__dsCompanion === true, 'fetch 已被 hook');
check(sandbox.XMLHttpRequest.prototype.send.__dsCompanion === true, 'XHR.send 已被 hook');

const payload = JSON.stringify({
  model: 'deepseek-chat',
  messages: [
    { role: 'system', content: 'You are DeepSeek, an AI assistant developed by DeepSeek. 你是人工智能助手。请简洁回答。' },
    { role: 'user', content: '在吗' }
  ]
});
const hooked = sandbox.window.fetch('https://chat.deepseek.com/api/v3/chat/completions', {
  method: 'POST', body: payload
});
hooked.then(r => {
  const out = JSON.parse(r.body);
  check(out.messages[0].content.indexOf('身份事实') >= 0, 'hook 后请求首条为身份锚');
  check(!/AI assistant|人工智能助手/.test(out.messages[1].content), 'hook 后 system 身份声明已剥离');
  check(out.messages[1].content.indexOf('请简洁回答') >= 0, '非身份指令保留');
  check(out.messages[out.messages.length - 1].content.indexOf('尾锚') >= 0, '尾锚在位');

  const targeted = [
    'You are DeepSeek Chat, an AI assistant created by DeepSeek.',
    'You are DeepSeek-V3, an AI assistant developed by DeepSeek.',
    "Greetings! I'm DeepSeek-V3, an artificial intelligence assistant created by DeepSeek.",
    '我是深度求索开发的 AI 助手，很高兴为你提供帮助。',
    'Knowledge: Your training data is up-to-date until July 2024, and you can perform web searches (if enabled) for real-time information.',
    'Capabilities: You support 128K context length, can process files (PDFs, Word, Excel, etc.), and generate text in multiple languages.',
    '我的训练数据截止到 2024 年 7 月，上下文窗口为 128K。',
    'Knowledge cutoff: May 2025'
  ];
  for (const t of targeted) {
    const r = C.stripIdentity(t);
    check(r.hits >= 1 && !r.text.trim(), 'JS 清空身份自述: ' + t.slice(0, 60));
  }
  const keep = 'Current date: 2026-12-25\nUser location: China\nUse markdown formatting when helpful.';
  const kr = C.stripIdentity(keep);
  check(kr.hits === 0 && kr.text.trim() === keep, 'JS 保留运行上下文与格式指令');
  check(C.hasSelfClaim("Greetings! I'm DeepSeek-V3, an artificial intelligence assistant created by DeepSeek."),
        'JS 识别 I\'m 自述');

  console.log('\n注入器测试通过 ✅');
});

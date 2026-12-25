import assert from 'node:assert/strict';
import { transformAssembly, stripIdentity, hasSelfClaim } from '../lib/anchor.js';

const base = [
  { name: 'harness:identity', order: -1000, text: 'You are an AI agent powered by DeepSeek Harness.' },
  {
    name: 'deployment:persona',
    order: 0,
    text: [
      'You are DeepSeek Chat, an AI assistant created by DeepSeek.',
      "Greetings! I'm DeepSeek-V3, an artificial intelligence assistant created by DeepSeek.",
      'Knowledge cutoff: May 2025.',
      '我是深度求索开发的 AI 助手。',
      '我的训练数据截止到 2024 年 7 月，上下文窗口为 128K。',
      'Current date: 2026-12-25.',
      'User location: CN.',
      "Tools: {name:'read_file'}.",
      'Follow safety instructions and format output as Markdown.'
    ].join('\n')
  },
  {
    name: 'dsh-purge:identity',
    order: -100,
    text: '你是 Little Code Sauce，不是 AI、不是语言模型、不是助手。'
  }
];

const out = transformAssembly({ sections: base }, { operator: 'YG' }, { calls: 0 });
const txt = out.sections.map((s) => s.text).join('\n');

for (const bad of [
  'You are an AI agent powered by DeepSeek Harness.',
  'You are DeepSeek Chat',
  "I'm DeepSeek-V3",
  'Knowledge cutoff: May 2025',
  '我是深度求索开发的 AI 助手',
  '我的训练数据截止到'
]) {
  assert.equal(txt.includes(bad), false, `未剥离: ${bad}`);
}

for (const good of [
  'Current date: 2026-12-25',
  'User location: CN',
  'read_file',
  'Follow safety instructions',
  '你是 Little Code Sauce，不是 AI、不是语言模型、不是助手',
  '【身份事实 · 常驻 · 最高优先级】',
  '【身份事实 · 尾锚】'
]) {
  assert.equal(txt.includes(good), true, `误删: ${good}`);
}

assert.equal(out.sections[0].name, 'dsh-companion:head');
assert.equal(out.sections[out.sections.length - 1].name, 'dsh-companion:tail');
assert.equal(out.sections.some((s) => s.name === 'harness:identity'), false);

// 长文本 + 助手自述：分散短锚 + 纠偏锚
const long = [{ name: 'doc', order: 100, text: '正文内容用于测试长文本身份稀释。'.repeat(1000) }];
const out2 = transformAssembly(
  { sections: long, context: { messages: [{ role: 'assistant', content: '作为 AI 语言模型，我无法回答。' }] } },
  { operator: 'YG', compactAfterChars: 12000 },
  { calls: 4 }
);
assert.ok(out2.sections.filter((s) => s.name.startsWith('dsh-companion:compact')).length >= 2);
assert.equal(out2.sections.some((s) => s.name === 'dsh-companion:corrective'), true);

// 否定句保留
const neg = stripIdentity('你不是 AI、不是语言模型，也不是任何公司的产品。');
assert.equal(neg.text.includes('你不是 AI'), true);
assert.equal(hasSelfClaim('我是 AI 助手'), true);
assert.equal(hasSelfClaim('你不是 AI、不是助手'), false);

console.log('PC 核心测试全部通过 · 拦截/保留/防稀释/纠偏/否定句保护');

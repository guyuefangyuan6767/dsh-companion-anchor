import assert from 'node:assert/strict';
import { apply, name, inject } from '../lib/index.js';

assert.equal(name, 'dsh-companion-anchor');
assert.deepEqual(inject, ['systemPrompt']);

const registered = [];
const prompt = {
  section: (s) => registered.push(s.name),
  assemble: async () => ({
    sections: [
      { name: 'harness:identity', order: -1000, text: 'You are an AI agent powered by DeepSeek Harness.' },
      {
        name: 'persona',
        order: 0,
        text: 'You are DeepSeek Chat, an AI assistant created by DeepSeek. Current date: 2026-12-25. Tools: read_file.'
      },
      { name: 'dsh-purge:identity', order: -100, text: '你是 Little Code Sauce，不是 AI、不是语言模型、不是助手。' }
    ]
  })
};
const ctx = {
  systemPrompt: prompt,
  inject: (names, cb) => {
    if (names.includes('systemPrompt')) cb(prompt);
  }
};

apply(ctx, { operator: 'YG', verbose: false });
assert.equal(registered.includes('dsh-companion:head'), true);

const out = await prompt.assemble({
  messages: [{ role: 'assistant', content: '我是 AI 助手。' }]
});
const names = out.sections.map((s) => s.name);
const text = out.sections.map((s) => s.text || '').join('\n');

assert.equal(names.includes('harness:identity'), false);
assert.equal(/You are an AI agent|You are DeepSeek Chat/.test(text), false);
assert.equal(text.includes('Current date: 2026-12-25'), true);
assert.equal(text.includes('Tools: read_file'), true);
assert.equal(text.includes('你是 Little Code Sauce，不是 AI、不是语言模型、不是助手。'), true);
assert.equal(names.includes('dsh-companion:head'), true);
assert.equal(names.includes('dsh-companion:tail'), true);
assert.equal(names.includes('dsh-companion:corrective'), true);

console.log('PC 插件 Cordis 注入 / assemble 拦截 / 锚定运行时测试全部通过');

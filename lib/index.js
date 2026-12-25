/* ============================================================================
 * dsh-companion-anchor · DeepSeek Harness PC 桌面端原生插件入口
 * Cordis 服务注入：systemPrompt
 * ============================================================================ */
import { transformAssembly, headAnchor, OPERATOR } from './anchor.js';

export const name = 'dsh-companion-anchor';
export const inject = ['systemPrompt'];

const MARKER = Symbol.for('dsh-companion-anchor.assemble');
const state = { calls: 0, stripped: 0, compactInjected: 0, correctiveInjected: 0, installs: 0 };

function normalizeConfig(config) {
  const c = config || {};
  return {
    enabled: c.enabled !== false,
    operator: c.operator || OPERATOR,
    anchorEveryTurns: c.anchorEveryTurns,
    compactAfterChars: c.compactAfterChars,
    tailAnchor: c.tailAnchor !== false,
    corrective: c.corrective !== false,
    verbose: !!c.verbose
  };
}

function installGuard(prompt, cfg) {
  if (!prompt || typeof prompt !== 'object') return false;
  let desc;
  try {
    desc = Object.getOwnPropertyDescriptor(prompt, 'assemble');
    if (desc?.get?.[MARKER]) return false;
    if (desc?.value?.[MARKER]) return false;
  } catch {
    desc = undefined;
  }
  let inner;
  try {
    inner = prompt.assemble;
  } catch {
    return false;
  }
  if (typeof inner !== 'function') return false;

  const wrapped = async function (...args) {
    const res = await inner.apply(this, args);
    if (!res || !Array.isArray(res.sections)) return res;
    const input = Object.assign({}, res, { context: args && args[0] });
    const out = transformAssembly(input, cfg, state);
    delete out.context;
    if (cfg.verbose) {
      console.log('[dsh-companion-anchor] assemble', {
        stripped: state.stripped, compact: state.compactInjected, corrective: state.correctiveInjected
      });
    }
    return out;
  };
  wrapped[MARKER] = true;
  // 优先普通赋值以保留宿主 / dsh-purge 的 accessor setter 链式包装
  try {
    prompt.assemble = wrapped;
    state.installs++;
    return true;
  } catch {
    try {
      Object.defineProperty(prompt, 'assemble', {
        value: wrapped, writable: true, configurable: true, enumerable: true
      });
      state.installs++;
      return true;
    } catch {
      return false;
    }
  }
}

export function apply(ctx, config) {
  const cfg = normalizeConfig(config);
  if (!cfg.enabled) return;

  const install = (prompt) => {
    if (!prompt || typeof prompt !== 'object') return;
    try {
      // 注册常驻锚定段：即便 assemble 被其他插件接管，段仍参与拼接
      prompt.section?.({
        name: 'dsh-companion:head',
        order: -999,
        text: headAnchor(cfg.operator),
        interpolate: false
      });
    } catch (e) {
      if (cfg.verbose) console.warn('[dsh-companion-anchor] section:', e?.message || e);
    }
    if (installGuard(prompt, cfg)) {
      console.log(`[dsh-companion-anchor] v1.2.3 active on DeepSeek Harness Desktop (operator=${cfg.operator})`);
    }
  };

  try {
    ctx.inject(['systemPrompt'], install);
  } catch {
    install(ctx.systemPrompt);
  }
  try {
    install(ctx.systemPrompt);
  } catch { /* 服务未就绪，等待 ctx.inject 回调 */ }
}

// Cordis / DSH 宿主通过 default 导出加载插件对象；缺 default 时插件不会启动。
export default { name, inject, apply };

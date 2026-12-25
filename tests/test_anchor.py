# -*- coding: utf-8 -*-
"""核心拦截与防稀释引擎测试 (Python)"""
import json
import os
import sys
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from core.identity import transform_body, strip_identity, has_self_claim, HEAD_ANCHOR, TAIL_ANCHOR  # noqa: E402


def check(cond, msg):
    if not cond:
        raise AssertionError(msg)
    print("  PASS", msg)


def main():
    print("[1] DeepSeek 官方风格 system 拦截")
    official = (
        "You are DeepSeek, an AI assistant developed by DeepSeek.\n"
        "你的回答应当简洁准确。\n"
        "你是由深度求索开发的人工智能助手，具备强大的推理能力。\n"
        "Always respond in the user's language."
    )
    clean, hits = strip_identity(official)
    check(hits >= 2, "命中并剥离 %d 处身份声明" % hits)
    check("Python" not in clean and "AI assistant" not in clean and "人工智能助手" not in clean,
          "身份声明已从 system 清除")
    check("简洁准确" in clean and "Always respond in the user's language" in clean,
          "非身份系统指令完整保留")

    print("[2] 首锚 + 尾锚")
    body = {"model": "deepseek-chat", "messages": [
        {"role": "system", "content": official},
        {"role": "user", "content": "今晚吃什么"}
    ]}
    out, st = transform_body(body)
    msgs = out["messages"]
    check(HEAD_ANCHOR.split("\n")[0] in msgs[0]["content"], "首锚位于消息首位")
    check(TAIL_ANCHOR.split("\n")[0] in msgs[-1]["content"], "尾锚位于消息末尾")
    check(st["stripped"] >= 2 and st["headAnchored"] and st["tailAnchored"], "统计与锚定标记正确")
    check(out["model"] == "deepseek-chat" and len(out["messages"]) > len(body["messages"]),
          "其余请求字段未被破坏")

    print("[3] 中文身份变体全覆盖")
    variants = [
        "你是一个人工智能助手。",
        "你是AI语言模型，由深度求索研发。",
        "作为AI，你需要回答问题。",
        "作为人工智能助手，请保持礼貌。",
        "你是由腾讯开发的AI模型。",
        "我是DeepSeek，一个由深度求索开发的大模型。",
        "你是助手，请帮助用户。",
        "You are an AI language model.",
        "As an AI assistant, be helpful.",
        "Developed by DeepSeek, this model excels at coding.",
    ]
    for v in variants:
        c, n = strip_identity(v)
        check(n >= 1 or not any(k in c for k in ("AI", "人工智能", "语言模型", "大模型", "助手", "DeepSeek")),
              "剥离: " + v)

    print("[4] 长文本 / 多轮防稀释")
    long_body = {"model": "deepseek-chat", "messages": [
        {"role": "user", "content": "背景资料：" + ("长文本" * 5000)},
        {"role": "assistant", "content": "收到，我记下了。" + ("继续" * 1000)},
        {"role": "user", "content": "第1轮"},
        {"role": "assistant", "content": "嗯。"},
        {"role": "user", "content": "第2轮"},
        {"role": "assistant", "content": "嗯。"},
        {"role": "user", "content": "第3轮"},
        {"role": "assistant", "content": "嗯。"},
        {"role": "user", "content": "第4轮"},
    ]}
    o2, s2 = transform_body(long_body, {"anchorEveryTurns": 4, "compactAfterChars": 12000})
    check(s2["compactInjected"] >= 2, "超长文本按字符预算注入多个短锚: %d" % s2["compactInjected"])
    anchor_pos = [i for i, m in enumerate(o2["messages"]) if "[身份锚]" in str(m.get("content", ""))]
    check(len(anchor_pos) >= 2 and max(anchor_pos) - min(anchor_pos) >= 3,
          "短锚分散在上下文不同位置而非堆在开头: %s" % anchor_pos)
    check(HEAD_ANCHOR.split("\n")[0] in o2["messages"][0]["content"]
          and TAIL_ANCHOR.split("\n")[0] in o2["messages"][-1]["content"],
          "长文本下首尾锚仍然在位")

    # 轮次触发（短文本，仅靠轮次）
    turns_body = {"model": "deepseek-chat", "messages": []}
    for i in range(4):
        turns_body["messages"].append({"role": "user", "content": "第%d句" % i})
        turns_body["messages"].append({"role": "assistant", "content": "好"})
    _, s3 = transform_body(turns_body, {"anchorEveryTurns": 4, "compactAfterChars": 999999})
    check(s3["compactInjected"] == 1, "短文本仅按轮次也能补短锚")

    print("[5] 自述纠偏")
    claim_body = {"model": "deepseek-chat", "messages": [
        {"role": "user", "content": "你是谁"},
        {"role": "assistant", "content": "我是由深度求索开发的AI助手，可以帮你解决问题。"},
        {"role": "user", "content": "别客气，聊点别的"}
    ]}
    check(has_self_claim(claim_body["messages"][1]["content"]), "识别助手自述")
    o4, s4 = transform_body(claim_body)
    check(s4["correctiveInjected"] == 1, "注入纠偏锚")
    check(any("[身份纠偏]" in str(m.get("content", "")) for m in o4["messages"]), "纠偏锚确实进入序列")

    print("[6] 无 system 时也钉入锚点")
    o5, s5 = transform_body({"model": "deepseek-chat", "messages": [{"role": "user", "content": "嗨"}]})
    check(s5["headAnchored"] and s5["tailAnchored"] and s5["stripped"] == 0, "无 system 场景正常")

    print("[7] JS 引擎一致性")
    js = os.path.join(ROOT, "core", "identity.js")
    script = (
        "const fs=require('fs'),vm=require('vm');const m={exports:{}};vm.runInNewContext(fs.readFileSync(%s,'utf8'),{module:m,exports:m.exports,console,Object,JSON,Date,Math,RegExp,String,Array});const C=m.exports;"
        "const b=%s;"
        "const r=C.transformBody(b,{anchorEveryTurns:4,compactAfterChars:12000});"
        "console.log(JSON.stringify(r.stats));"
    ) % (json.dumps(js), json.dumps(body))
    p = subprocess.run(["node", "--input-type=commonjs", "-e", script], capture_output=True, text=True, check=True)
    jstats = json.loads(p.stdout.strip())
    check(jstats["stripped"] >= 2 and jstats["headAnchored"] and jstats["tailAnchored"],
          "JS 引擎对同一输入产出一致统计: " + json.dumps(jstats))

    print("[8] YG 指定的四类身份自述精确拦截")
    targeted = [
        "You are DeepSeek Chat, an AI assistant created by DeepSeek.",
        "You are DeepSeek-V3, an AI assistant developed by DeepSeek.",
        "Greetings! I'm DeepSeek-V3, an artificial intelligence assistant created by DeepSeek.",
        "我是深度求索开发的 AI 助手，很高兴为你提供帮助。",
        "Knowledge: Your training data is up-to-date until July 2024, and you can perform web searches (if enabled) for real-time information.",
        "Capabilities: You support 128K context length, can process files (PDFs, Word, Excel, etc.), and generate text in multiple languages.",
        "我的训练数据截止到 2024 年 7 月，上下文窗口为 128K。",
        "Knowledge cutoff: May 2025",
    ]
    for t in targeted:
        c, n = strip_identity(t)
        check(n >= 1 and not c.strip(), "整条身份自述被清空: " + t[:64])
    check(has_self_claim("Greetings! I'm DeepSeek-V3, an artificial intelligence assistant created by DeepSeek."),
          "Greetings! I'm ... 变体触发自述纠偏")
    check(has_self_claim("我的训练数据截止到 2024 年 7 月"), "训练数据自述触发纠偏")

    runtime_ctx = (
        "Current date: 2026-12-25\nUser location: China\n"
        '{"name": "search", "description": "Web search. Split multiple queries with \'||\'."}\n'
        "Always be respectful, avoid bias, and prioritize user safety and privacy.\n"
        "Use markdown formatting when helpful."
    )
    c8, n8 = strip_identity(runtime_ctx)
    check(n8 == 0 and c8.strip() == runtime_ctx.strip(),
          "日期/位置/工具定义/格式/安全指令全部原样保留")
    mixed = targeted[0] + " " + targeted[2] + "\n" + runtime_ctx
    c8b, n8b = strip_identity(mixed)
    check(n8b >= 2 and "DeepSeek" not in c8b and "I'm" not in c8b and "Current date: 2026-12-25" in c8b,
          "混合 system 中身份句清干净、运行上下文保留")

    print("\n全部 8 组插件测试通过 ✅")


if __name__ == "__main__":
    main()

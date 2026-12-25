#!/usr/bin/env bash
# dsh-companion-anchor v1.2.3 — DSH bundle 一键安装（桌面端 CLI / 通用 dsh 命令）
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
PROFILE="${1:-desktop}"
DSH="${DSH_BIN:-dsh}"
if ! command -v "$DSH" >/dev/null 2>&1; then
  echo "[!] 未找到 dsh 命令；可设置 DSH_BIN 指向 DeepSeek Harness 内置 CLI。" >&2
  exit 1
fi
"$DSH" plugin --profile "$PROFILE" add "file:$DIR"
echo "[OK] 已装入 profile=$PROFILE。请退出并重启 DSH 后新开会话。"

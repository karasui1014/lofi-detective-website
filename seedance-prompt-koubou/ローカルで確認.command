#!/bin/bash
# ローカルでシーダンス2.5プロンプト工房を起動します
# 1つ上のフォルダから配信します（全ツール共通の shared フォルダを読むため）
cd "$(dirname "$0")" || exit 1
NAME="$(basename "$PWD")"
cd ..
open "http://localhost:8941/$NAME/"
python3 -m http.server 8941

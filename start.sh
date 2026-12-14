#!/bin/sh
set -e
cd "$(dirname "$0")"
if ! node -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)" 2>/dev/null; then
  echo "Node.js 24 буюу шинэ хувилбарыг https://nodejs.org/ сайтаас татаж суулгана уу."
  exit 1
fi
[ -d node_modules ] || npm install
exec npm start -- --open

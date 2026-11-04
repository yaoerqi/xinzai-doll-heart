#!/bin/sh
set -eu
cd -- "$(dirname -- "$0")"
if [ ! -f .env ]; then
  printf '%s\n' '先将 .env.example 复制为 .env，并填写自己的真实域名。'
  exit 1
fi
if grep -Eq 'your-domain\.example|chatgpt\.site|localhost' .env; then
  printf '%s\n' '.env 仍然是占位域名或旧地址，请填写实际准备好的独立域名。'
  exit 1
fi
if [ ! -f public/index.html ]; then
  printf '%s\n' '缺少 public/index.html，请使用完整的独立发布包。'
  exit 1
fi
docker compose config --quiet
docker compose up -d
printf '%s\n' '服务已启动。首次证书申请需域名解析正确、80/443端口可达。'
printf '%s\n' '查看状态：docker compose ps；查看日志：docker compose logs --tail 50 web'

#!/usr/bin/env bash
# Слияние feature-ветки в main.
#   ./scripts/merge-to-main.sh [имя-ветки]
# Перед merge прогоняет lint, typecheck и тесты. Прямой коммит в main запрещён.
set -euo pipefail

BRANCH="${1:-$(git rev-parse --abbrev-ref HEAD)}"

if [ "$BRANCH" = "main" ]; then
  echo "ERROR: вы уже на main — merge выполняется из feature-ветки." >&2
  exit 1
fi

if ! [[ "$BRANCH" =~ ^(feature|fix)/ ]]; then
  echo "ERROR: ветка должна называться feature/* или fix/* (получено: $BRANCH)." >&2
  exit 1
fi

if [ -n "$(git status --porcelain)" ]; then
  echo "ERROR: рабочее дерево грязное — сначала закоммитьте изменения." >&2
  exit 1
fi

echo "==> lint"
pnpm lint
echo "==> typecheck"
pnpm typecheck
echo "==> test"
pnpm test

echo "==> merge $BRANCH -> main"
git checkout main
git merge --no-ff "$BRANCH" -m "chore: merge $BRANCH into main"
git checkout "$BRANCH"

echo "Готово: $BRANCH смержена в main (local only, без push)."

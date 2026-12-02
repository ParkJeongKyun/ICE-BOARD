#!/usr/bin/env bash
# 운영 배포: package.json 버전을 올려 커밋하고 같은 이름의 태그 (v0.9.2)를 푸시
# 태그가 푸시되면 GitHub Actions (deploy.yml)가 테스트·빌드 후 board.ice-forensic.com에 배포 (태그와 package.json 버전이 같아야 함)
#
#   npm run release            → 0.9.1 → 0.9.2 (patch, 기본)
#   npm run release -- minor   → 0.9.1 → 0.10.0 (규칙·통신이 바뀌어 예전 화면과 같이 못 할 때)
#   npm run release -- 1.0.0   → 그 버전으로
#   npm run release -- last    → 버전은 그대로, 가장 최근 태그 (지금 버전 v0.9.1)를 새 커밋으로 옮겨 덮어씀 (ICE·ICE-DOCS와 같은 옵션)
#
# 배포만 실패했다면 버전을 또 올리지 말고 실패한 Actions 실행을 다시 돌리면 됨 (gh run rerun)
set -euo pipefail

bump=${1:-patch}
case "$bump" in
  patch | minor | major | last | [0-9]*.[0-9]*.[0-9]*) ;;
  *)
    echo "사용법: npm run release [-- patch | minor | major | last | 1.2.3]"
    exit 1
    ;;
esac

branch=$(git branch --show-current)
if [ "$branch" != "main" ]; then
  echo "main 브랜치에서 실행하세요 (현재: $branch)"
  exit 1
fi
if [ -n "$(git status --porcelain)" ]; then
  echo "커밋하지 않은 변경이 있습니다. 먼저 커밋하세요."
  exit 1
fi

git fetch origin --tags --force
if ! git merge-base --is-ancestor origin/main main; then
  echo "원격 main에 로컬에 없는 커밋이 있습니다. 먼저 git pull 하세요."
  exit 1
fi

# 지난 배포 이후 바뀐 것이 없으면 확인
last=$(git tag --list 'v*' --sort=-v:refname | head -1)
if [ -n "$last" ] && [ "$(git rev-list "$last"..main --count)" = 0 ]; then
  echo "지난 배포($last) 이후 새 커밋이 없습니다."
  echo "배포가 실패해서 다시 돌리려면: gh run rerun --failed \$(gh run list --workflow deploy.yml --limit 1 --json databaseId --jq '.[0].databaseId')"
  exit 0
fi

current=$(node -p "require('./package.json').version")
if [ "$bump" = "last" ]; then
  next=$current
else
  next=$(npm version "$bump" --no-git-tag-version --allow-same-version >/dev/null && node -p "require('./package.json').version")
  # 확인 전이므로 일단 되돌려 둠 (확인하면 다시 올림)
  git checkout -q -- package.json package-lock.json
fi
tag="v$next"
old=$(git rev-parse -q --verify "refs/tags/$tag^{commit}" || true)
if [ "$bump" = "last" ] && [ -z "$old" ]; then
  echo "덮어쓸 $tag 태그가 없습니다. 새 버전으로 내려면 npm run release"
  exit 1
fi
if [ -n "$old" ] && [ "$bump" != "last" ]; then
  echo "$tag 태그가 이미 있습니다. 덮어쓰려면 npm run release -- last, 아니면 다른 버전을 고르세요 (npm run release -- 1.2.3)."
  exit 1
fi

echo "배포 전에 타입 검사·테스트·빌드를 실행합니다."
npm run build --silent >/dev/null

echo
if [ -n "$old" ]; then
  echo "버전 $next 그대로, $tag 태그를 새 커밋으로 옮겨 덮어씁니다."
else
  echo "$current → $next ($tag)로 배포합니다."
fi
[ -n "$last" ] && echo "지난 배포: $last ($(git rev-list "$last"..main --count)개 커밋 이후)"
read -r -p "계속할까요? [y/N] " answer
[ "$answer" = "y" ] || { echo "취소했습니다."; exit 0; }

npm version "$next" --no-git-tag-version --allow-same-version >/dev/null
# 버전 (빌드 때 다시 만든 글꼴이 바뀌었으면 그것도) 커밋, 이미 그 버전이면 (태그만 다시 푸시할 때) 건너뜀
git diff --quiet || git commit -q -am "chore: $next"
git push origin main
git tag -f "$tag" >/dev/null
if ! git push -f origin "$tag"; then
  # 푸시하지 못한 태그가 원격과 다르게 남지 않도록 되돌림
  if [ -n "$old" ]; then
    git tag -f "$tag" "$old" >/dev/null
  else
    git tag -d "$tag" >/dev/null
  fi
  echo "태그를 푸시하지 못했습니다. 다시 실행하세요 (버전 커밋은 이미 푸시됨: npm run release -- $next)."
  exit 1
fi

echo
echo "배포를 시작했습니다 ($tag)."
echo "진행 상황: https://github.com/ParkJeongKyun/ICE-BOARD/actions"
echo "터미널에서 보기: gh run watch"

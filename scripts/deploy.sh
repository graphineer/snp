#!/usr/bin/env bash
# Publishes the site through GitHub Pages. The repository
# graphineer/shalumov-partners serves https://shalumov-partner.de from its
# main branch; this script builds the site and commits the result there.
#
#   scripts/deploy.sh staging
#       Build with the prefix /staging and noindex on every page, and put it
#       into the folder staging/ of the Pages repository:
#       https://shalumov-partner.de/staging/
#       The live site itself is not touched.
#
#   scripts/deploy.sh development
#       The same for trying out designs that are not ready for staging:
#       https://shalumov-partner.de/development/
#
#   scripts/deploy.sh production --confirm
#       Replace the live site with this build. CNAME, staging/ and
#       development/ are kept.
#
# Options
#   --dry-run       build and commit in the local deploy copy, but do not push;
#                   look at the result with: git -C .build/live show --stat
#   --branch NAME   push to NAME instead of main, to review the change as a
#                   branch on GitHub before it goes online
#   --confirm       required for production
#   --allow-dirty   deploy although this repository has uncommitted changes
#
# Environment
#   LIVE_REPO   git URL of the Pages repository
#               (default https://github.com/graphineer/shalumov-partners.git)
#   LIVE_DIR    local copy used for deploying (default .build/live). It is
#               reset to the remote branch on every run, so keep no own work in it.
set -euo pipefail

usage() { echo "Usage: scripts/deploy.sh staging|development|production [--dry-run] [--branch NAME] [--confirm] [--allow-dirty]" >&2; exit 2; }

target="${1:-}"; [ $# -gt 0 ] && shift
dry=0; branch=main; confirm=0; allow_dirty=0
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) dry=1 ;;
    --branch) [ $# -ge 2 ] || usage; branch="$2"; shift ;;
    --confirm) confirm=1 ;;
    --allow-dirty) allow_dirty=1 ;;
    *) echo "Unknown option: $1" >&2; usage ;;
  esac
  shift
done
case "$target" in staging|development|production) ;; *) usage ;; esac

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LIVE_REPO="${LIVE_REPO:-https://github.com/graphineer/shalumov-partners.git}"
DEFAULT_LIVE_DIR="$ROOT/.build/live"
LIVE_DIR="${LIVE_DIR:-$DEFAULT_LIVE_DIR}"
DOMAIN="shalumov-partner.de"

if [ "$target" = production ] && [ $confirm -eq 0 ] && [ $dry -eq 0 ]; then
  echo "Production replaces the live site at https://$DOMAIN/." >&2
  echo "Run again with --confirm, or with --dry-run to look at the change first." >&2
  exit 2
fi

# Every deploy should match a commit of this repository.
cd "$ROOT"
if [ -n "$(git status --porcelain)" ]; then
  if [ $allow_dirty -eq 0 ]; then
    echo "This repository has uncommitted changes. Commit them first (or pass --allow-dirty)." >&2
    exit 1
  fi
  src="$(git rev-parse --short HEAD) with local changes"
else
  src="$(git rev-parse --short HEAD)"
fi
src_subject="$(git log -1 --format=%s)"

# 1. Build into .build/<target>
out="$ROOT/.build/$target"
if [ "$target" != production ]; then
  node scripts/generate.js --out "$out" --base "/$target" --noindex
else
  node scripts/generate.js --out "$out"
fi

# 2. A clean copy of the Pages repository at the target branch
if [ ! -d "$LIVE_DIR/.git" ]; then
  mkdir -p "$(dirname "$LIVE_DIR")"
  git clone --quiet "$LIVE_REPO" "$LIVE_DIR"
fi
if [ "$LIVE_DIR" != "$DEFAULT_LIVE_DIR" ] && [ -n "$(git -C "$LIVE_DIR" status --porcelain)" ]; then
  echo "$LIVE_DIR has uncommitted changes; not touching it." >&2
  exit 1
fi
git -C "$LIVE_DIR" fetch --quiet origin
start="origin/main"
git -C "$LIVE_DIR" rev-parse --verify --quiet "refs/remotes/origin/$branch" >/dev/null && start="origin/$branch"
git -C "$LIVE_DIR" checkout --quiet -B "$branch" "$start"
git -C "$LIVE_DIR" reset --quiet --hard "$start"
git -C "$LIVE_DIR" clean -fdq
before="$(git -C "$LIVE_DIR" rev-parse --short HEAD)"

# 3. Put the build in place
cd "$LIVE_DIR"
if [ "$target" != production ]; then
  rm -rf "$target"
  mkdir "$target"
  cp -a "$out/." "$target/"
else
  find . -mindepth 1 -maxdepth 1 ! -name .git ! -name CNAME ! -name staging ! -name development -exec rm -rf {} +
  cp -a "$out/." .
fi
if [ "$(tr -d '[:space:]' < CNAME 2>/dev/null)" != "$DOMAIN" ]; then
  echo "CNAME in the Pages repository must read $DOMAIN; stopping without a commit." >&2
  exit 1
fi

# 4. Commit and push
git add -A
if git diff --cached --quiet; then
  echo "Nothing to publish: $target already matches this build."
  exit 0
fi
case "$target" in
  staging) label="Staging"; url="https://$DOMAIN/staging/" ;;
  development) label="Development"; url="https://$DOMAIN/development/" ;;
  *) label="Production"; url="https://$DOMAIN/" ;;
esac
git commit --quiet -m "$label: shalumov-partner $src ($src_subject)"
git --no-pager show --stat --format="%h %s" HEAD | tail -n 1

if [ $dry -eq 1 ]; then
  echo "Dry run: committed in $LIVE_DIR, nothing pushed."
  echo "Look at it with: git -C $LIVE_DIR show --stat"
  exit 0
fi

git push --quiet origin "HEAD:refs/heads/$branch"
if [ "$branch" = main ]; then
  echo "Published. GitHub Pages usually shows it within one or two minutes: $url"
  echo "To undo: git -C $LIVE_DIR revert --no-edit HEAD && git -C $LIVE_DIR push origin HEAD:main"
  echo "(the previous state is commit $before)"
else
  echo "Pushed to branch $branch of the Pages repository. It goes online once it is merged into main."
fi

#!/usr/bin/env bash
# With an authenticated GitHub CLI, publish the checked static build from the current commit.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
export GIT_TERMINAL_PROMPT=0
remote=${1:-origin}
sha=$(git rev-parse HEAD)
tree=$(git rev-parse "$sha:site")
prior=$(git ls-remote "$remote" refs/heads/gh-pages | cut -f1)
parents=()
if [[ -n "$prior" ]]; then
  git fetch "$remote" refs/heads/gh-pages
  parents=(-p "$prior")
fi
deployed=$(printf 'Publish catalog from %s\n' "$sha" | git commit-tree "$tree" "${parents[@]}")
git push "$remote" "$deployed:refs/heads/gh-pages"
test "$(git ls-remote "$remote" refs/heads/gh-pages | cut -f1)" = "$deployed"
printf '%s\n' "$deployed"

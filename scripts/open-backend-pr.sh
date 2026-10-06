#!/usr/bin/env bash
# Commit the vendored plugin build in a backend checkout, push it to a release
# branch and open a pull request. The release workflow
# (.github/workflows/release-to-backend.yml) runs it after
# scripts/release-to-backend.sh has updated the checkout.
#
#   bash scripts/open-backend-pr.sh <backend-checkout>
#
# Environment:
#   GH_TOKEN      token with write access to the backend repo: Contents and
#                 Pull requests (read and write)
#   DRY_RUN=true  commit locally and print the diff and the pull request text,
#                 check the token with `git push --dry-run`, push nothing and
#                 open nothing
#   BACKEND_REPO  default taimoor-shan/infiniytree-backend
#   BASE_BRANCH   default: the branch that is checked out in the backend
set -euo pipefail

backend="${1:?Usage: open-backend-pr.sh <backend-checkout>}"
plugin_root="$(cd "$(dirname "$0")/.." && pwd)"
backend="$(cd "$backend" && pwd)"

plugin() { git -C "$plugin_root" "$@"; }

name="$(cd "$plugin_root" && node -p "require('./package.json').name")"
version="$(cd "$plugin_root" && node -p "require('./package.json').version")"
tag="v$version"
repo="${BACKEND_REPO:-taimoor-shan/infiniytree-backend}"
plugin_repo="${GITHUB_REPOSITORY:-taimoor-shan/medusa-plugin-sales-commission}"
base="${BASE_BRANCH:-$(git -C "$backend" rev-parse --abbrev-ref HEAD)}"
branch="release/sales-commission-$version"
dry_run="${DRY_RUN:-false}"

if [ "$dry_run" != "true" ] && [ -z "${GH_TOKEN:-}" ]; then
  echo "GH_TOKEN is not set: it needs write access to $repo" >&2
  exit 1
fi

# A dry run can start from a branch, where the tag doesn't exist yet
ref="$tag"
plugin rev-parse -q --verify "refs/tags/$tag" >/dev/null || ref=HEAD
previous="$(plugin describe --tags --abbrev=0 --match 'v[0-9]*' "$ref^" 2>/dev/null || true)"

migrations=""
if [ -n "$previous" ]; then
  migrations="$(plugin diff --name-only "$previous" "$ref" -- 'src/modules/*/migrations/*')"
fi

body="$(mktemp)"
{
  printf 'Version `%s` of `%s`, built by CI from [`%s`](https://github.com/%s/tree/%s) and vendored into `vendor/`. Only `package.json`, `yarn.lock` and `vendor/` change.\n\n' \
    "$version" "$name" "$tag" "$plugin_repo" "$tag"
  if [ -n "$previous" ]; then
    printf 'Changes since `%s`: https://github.com/%s/compare/%s...%s\n\n' \
      "$previous" "$plugin_repo" "$previous" "$tag"
  fi

  printf '## Database migration\n\n'
  if [ -z "$previous" ]; then
    printf 'No earlier release tag was found, so this could not be checked. Look in `src/modules/*/migrations` of the plugin and run `db:migrate` if in doubt.\n\n'
  elif [ -n "$migrations" ]; then
    printf '**This release changes the database.** After `yarn build` and before restarting, run:\n\n```\ncd .medusa/server && npx medusa db:migrate\n```\n\nNew or changed migration files:\n\n'
    printf '%s\n' "$migrations" | sed 's/^/- `/; s/$/`/'
    printf '\n'
  else
    printf 'No migration in this release.\n\n'
  fi

  cat <<'EOF'
## Deploying

1. Back up the database.
2. On the server: `git pull`, `yarn install`, `yarn build`.
3. Migrate if the section above says so, then restart the backend.
4. Check the plugin version the server runs:
   `grep '"version"' .medusa/server/node_modules/medusa-plugin-sales-commission/package.json`

_Opened automatically by the release workflow of the plugin repo._
EOF
} > "$body"

cd "$backend"
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git checkout -q -B "$branch"

# The release script should only touch these paths; anything else is a surprise
unexpected="$(git status --porcelain | grep -v -E '^.. (package\.json|yarn\.lock|vendor/)' || true)"
if [ -n "$unexpected" ]; then
  echo "Unexpected changes in the backend checkout, refusing to commit them:" >&2
  echo "$unexpected" >&2
  exit 1
fi

git add package.json yarn.lock vendor
if git diff --cached --quiet; then
  echo "The backend already has $name $version vendored: nothing to do."
  exit 0
fi
git commit -q -m "chore(deps): update sales commission plugin to $version" \
  -m "Built by CI from $plugin_repo@$tag."

title="chore(deps): update sales commission plugin to $version"

echo "---- Changes in the backend"
git show --stat --format='%s' HEAD
echo "---- Pull request: $title"
cat "$body"

if [ "$dry_run" = "true" ]; then
  echo "---- Dry run: checking that the token can push (nothing is pushed)"
  git push --dry-run --force origin "HEAD:refs/heads/$branch"
  echo "Dry run finished. Nothing was pushed and no pull request was opened."
  exit 0
fi

# The branch belongs to this workflow, so a re-run may overwrite it
git push --force origin "HEAD:refs/heads/$branch"

owner="${repo%%/*}"
url="$(gh api "repos/$repo/pulls?state=open&head=$owner:$branch" --jq '.[0].html_url // empty')"
if [ -n "$url" ]; then
  echo "A pull request for $branch is already open and now has the new commit: $url"
else
  url="$(gh api "repos/$repo/pulls" \
    -f title="$title" -f head="$branch" -f base="$base" -F body=@"$body" \
    --jq .html_url)"
  echo "Opened $url"
fi

if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  echo "Backend pull request: $url" >> "$GITHUB_STEP_SUMMARY"
fi

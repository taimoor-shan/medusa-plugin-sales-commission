#!/usr/bin/env bash
# Build the plugin, pack it into the backend's vendor/ folder and point the
# backend at the new tarball.
#
#   npm version patch --no-git-tag-version   # a release needs a new version
#   npm run release:backend [path-to-backend]   # default: ../infiniytree-backend
set -euo pipefail

backend="${1:-../infiniytree-backend}"
cd "$(dirname "$0")/.."

if [ ! -d "$backend" ]; then
  echo "Backend folder not found: $backend" >&2
  exit 1
fi
backend="$(cd "$backend" && pwd)"

name="$(node -p "require('./package.json').name")"
version="$(node -p "require('./package.json').version")"
tarball="$name-$version.tgz"

# The same file name with different content would confuse Yarn's lockfile
# checksum, so every release gets its own version.
if [ -e "$backend/vendor/$tarball" ]; then
  echo "$tarball is already vendored. Bump the version first: npm version patch --no-git-tag-version" >&2
  exit 1
fi

npm run build
mkdir -p "$backend/vendor"
npm pack --pack-destination "$backend/vendor" --silent >/dev/null

# Earlier builds stay in git history; the backend only needs the current one
find "$backend/vendor" -name "$name-*.tgz" ! -name "$tarball" -delete

cd "$backend"
yarn add "$name@file:./vendor/$tarball"

echo
echo "Vendored $name $version into $backend/vendor"
echo "Commit package.json, yarn.lock and vendor/ in the backend, then deploy."

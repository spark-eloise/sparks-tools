#!/usr/bin/env bash
# 1. First run only: fetch page.html and data.json from the V2 gist (checksums verified).
# 2. Apply any patch in patches/ that is not yet listed in patches/applied.txt.
set -euo pipefail
cd "$(dirname "$0")/.."
GIST=https://gist.githubusercontent.com/spark-eloise/a89a5ff8f88bf26d03619910196eb6de/raw/105495ed63bf4b33b0e4f49df003fb12d9f211c2
fetch() { # file sha256
  curl -fsSL "$GIST/$1" -o "$1"
  echo "$2  $1" | sha256sum -c - || { echo "Checksum mismatch for $1"; rm -f "$1"; exit 1; }
}
[ -f page.html ] || fetch page.html bec7d87ebad01de5d6dbcb53b1ac6f98b992b6e5dd0f17de77d869828cd7c041
[ -f data.json ] || fetch data.json dec84bbcc6a4ef2e270478826a3dfe6dffb3f3232f8f97d63d467a099f3f636e
touch patches/applied.txt
for p in patches/*.patch; do
  [ -e "$p" ] || continue
  n=$(basename "$p")
  grep -qx "$n" patches/applied.txt && continue
  git apply --whitespace=nowarn "$p"
  echo "$n" >> patches/applied.txt
  echo "applied $n"
done

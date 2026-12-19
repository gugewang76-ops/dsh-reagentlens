#!/usr/bin/env bash
# Local DSH integration test for Linux. Keep the host installation read-only.
set -euo pipefail
umask 077
cd -- "$(dirname -- "$0")/.."
root=$PWD
mkdir -p .host-test
if [[ -z ${DSH_MODULES:-} && -f .host-test/modules.path ]]; then
  DSH_MODULES=$(<.host-test/modules.path)
fi
modules=$(realpath -- "${DSH_MODULES:-node_modules}")
cli=$modules/@deepseek-ai/dsh/lib/bin.js
[[ -f "$cli" ]] || { echo 'Point DSH_MODULES at a node_modules directory containing @deepseek-ai/dsh.' >&2; exit 2; }
# Do not inherit account credentials, profile settings or a user's browser cache.
if [[ ${1:-} != --isolated ]]; then
  run=$(mktemp -d "$root/.host-test/run.XXXXXXXX")
  mkdir "$run/home" "$run/tmp" "$run/work"
  exec env -i PATH="$modules/node-linux-x64/bin:$PATH" LANG=C.UTF-8 HOME="$run/home" \
    DSH_HOME="$run/home/.dsh" TMPDIR="$run/tmp" DSH_MODULES="$modules" HOST_TEST_DIR="$run" \
    TEST_UPGRADE_FROM="${TEST_UPGRADE_FROM:-}" LIVE_PAPERS="${LIVE_PAPERS:-0}" MOCK_PROVIDER="${MOCK_PROVIDER:-0}" CI=true NO_COLOR=1 bash scripts/host-test.sh --isolated
fi
run=$HOST_TEST_DIR
[[ "$run" = "$root"/.host-test/run.???????? && "$DSH_HOME" = "$run/home/.dsh" ]] || exit 2
name=dsh-reagentlens
profile=reagentlens-check
version=$(node -p 'require("./package.json").version')
archive=$root/build/$name-$version.tgz
target=$archive
if [[ -n $TEST_UPGRADE_FROM ]]; then
  [[ $TEST_UPGRADE_FROM =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && -f $target ]] || exit 3
  version=$TEST_UPGRADE_FROM
  archive=$root/build/$name-$version.tgz
  [[ -f $archive ]] || exit 3
fi
installed=0
server=
dsh() { node "$cli" "$@"; }
stop_host() {
  if [[ -n $server ]]; then
    kill -TERM "$server" 2>/dev/null || true
    for _ in {1..50}; do kill -0 "$server" 2>/dev/null || break; sleep .1; done
    kill -KILL "$server" 2>/dev/null || true
    wait "$server" 2>/dev/null || true
    server=
  fi
}
cleanup() {
  status=$?
  trap - EXIT
  stop_host
  if [[ -n ${mockpid:-} ]]; then
    kill "$mockpid" 2>/dev/null || true
    cat "$run/mock.log"
  fi
  if [[ -n $TEST_UPGRADE_FROM && -e "$run/web.log" ]]; then
    grep -Ei 'typert|reagentlens|reagentWarehouse|reagent-warehouse|invocation-unavailable|gateway/' "$run/web.log" | sed -E 's/(token=|Bearer |sk-)[^ ]+/\1[redacted]/g' |cut -c1-180|tail -15||true
  fi
  # The startup log contains a one-time login URL.
  : > "$run/web.log"
  if ((installed)); then
    dsh plugin --profile "$profile" remove "$name" >"$run/remove.log" 2>&1 &&
      dsh --profile "$profile" --dump-config >"$run/after.yml" &&
      ! grep -Fxq "# == $name" "$run/after.yml" &&
      echo 'PASS removed plugin from test profile' ||
      { echo 'FAIL plugin removal' >&2; status=1; }
  fi
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
echo "Isolated test $run"
echo "Node $(node -v), DSH $(dsh --version), pnpm $(pnpm --version)"
cd "$run/work"
dsh --profile "$profile" --from-default-profile web --dump-config > "$run/before.yml"
if [[ -f "$archive" ]]; then
  dsh plugin --profile "$profile" add "$archive" >"$run/add.log" 2>&1 ||
    { cat "$run/add.log" >&2; exit 1; }
  installed=1
  dsh --profile "$profile" --dump-config > "$run/installed.yml"
  grep -Fxq "# == $name" "$run/installed.yml" || { echo 'Plugin missing from configuration.' >&2; exit 1; }
  echo "PASS installed $name@$version, bundle in composed profile"
else
  echo "No archive, checking Web host alone. Build $name-$version.tgz for full coverage."
fi
if [[ $MOCK_PROVIDER == 1 ]]; then
  node "$root/scripts/mock-provider.mjs" >"$run/mock.log" 2>&1 &
  mockpid=$!
  for _ in {1..100}; do [[ -s "$run/provider.url" ]] && break; sleep .05; done
  export DEEPSEEK_BASE_URL=$(<"$run/provider.url")
  [[ $DEEPSEEK_BASE_URL == http://127.0.0.1:*/anthropic ]] || exit 3
  export DEEPSEEK_API_KEY=sk-synthetic-fixture-only
fi
node "$cli" --profile "$profile" --host 127.0.0.1 --port 0 --no-open > "$run/web.log" 2>&1 </dev/null &
server=$!
url=
for _ in {1..180}; do
  kill -0 "$server" 2>/dev/null || break
  url=$(grep -Eo 'http://127\.0\.0\.1:[0-9]+/\?token=[a-zA-Z0-9._~%+-]+' "$run/web.log" | head -1 || true)
  [[ -z "$url" ]] || break
  sleep 0.25
done
if [[ -z $url ]]; then
  echo 'No Web login link after startup.' >&2
  tail -20 "$run/web.log" | sed -E 's/(token=)[^[:space:]]+/\1[redacted]/g' >&2
  exit 1
fi
origin=${url%%\?*}
http_code=$(curl -sS --max-time 10 -o /dev/null --write-out '%{http_code}' "$origin")
[[ "$http_code" = 401 ]] || { echo "Unexpected unauthenticated response: $http_code" >&2; exit 1; }
echo "PASS Web available at ${origin}?token=<redacted>"
if ((installed)); then
  cd "$root"
  if [[ -n $TEST_UPGRADE_FROM ]]; then
    node scripts/upgrade-test.mjs "$url" "$target" 2>&1 | sed -u -E 's/(token=)[a-zA-Z0-9._~%+-]+/\1[redacted]/g'
  else
    node scripts/e2e.mjs "$url" 2>&1 | sed -u -E 's/(token=)[a-zA-Z0-9._~%+-]+/\1[redacted]/g'
  fi
  echo 'PASS browser checks'
else
  # With no browser run, verify DSH accepts the login and creates a session.
  LOGIN_URL="$url" node --input-type=module <<'SMOKE'
const response = await fetch(process.env.LOGIN_URL, { redirect: 'manual' })
if (response.status !== 303 || !response.headers.has('set-cookie')) {
  throw new Error('DSH did not establish a local Web session')
}
console.log('PASS local login redirect and session cookie')
SMOKE
fi

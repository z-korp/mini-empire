#!/bin/sh
# Run in WSL or Linux. Copies the sources out of /mnt/c (too slow), checks, tests and builds web/mini.wasm.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
export PATH="$HOME/.blood/bin:$HOME/llvm/bin:$PATH"
export BLOOD_CC="${BLOOD_CC:-$HOME/llvm/bin/clang}" BLOOD_WASM_LD="${BLOOD_WASM_LD:-$HOME/llvm/bin/wasm-ld}"
work="${WORK:-$HOME/.cache/mini-empire}"
mkdir -p "$work/sim"
cp "$here/package.blood" "$work/"
rm -f "$work"/sim/*.blood
cp "$here"/sim/*.blood "$work/sim/"
cd "$work"
blood check
blood test
blood lint
blood build mini.js_step --emit cdylib --target wasm32-unknown-unknown -o mini.wasm
blood build mini.main -o mini
cp mini.wasm "$here/web/mini.wasm"
ls -l mini.wasm

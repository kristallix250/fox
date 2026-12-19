#!/data/data/com.termux/files/usr/bin/bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Run with bash on Termux or Linux. No secret is written or echoed.
set -euo pipefail
set +x
cd "$(dirname "${BASH_SOURCE[0]}")/.."
export FOX_MODEL_PROVIDER=groq
export FOX_MODEL_NAME="${FOX_MODEL_NAME:-openai/gpt-oss-20b}"
unset FOX_MODEL_PROFILE
if [[ -z "${GROQ_API_KEY:-}" && -z "${GROQ_API_KEY_FILE:-}" ]]; then
  if [[ ! -t 0 ]]; then
    printf '%s\n' 'GROQ_API_KEY or GROQ_API_KEY_FILE required in noninteractive mode.' >&2
    exit 2
  fi
  read -r -s -p 'Groq API key (hidden input; not saved): ' GROQ_API_KEY
  printf '\n'
  export GROQ_API_KEY
fi
case "${1:-}" in
  probe) exec node src/provider-check.mjs --live ;;
  chat) exec node src/leitstand.mjs ;;
  workflow) exec node src/workflow.mjs "${2:-example-workflow.json}" "${3:-fox-workflow-groq}" ;;
  *) printf '%s\n' 'Usage: bash scripts/connect-groq.sh probe|chat|workflow [CONTRACT] [DIRECTORY]' >&2; exit 2 ;;
esac

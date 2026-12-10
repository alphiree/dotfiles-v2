#!/usr/bin/env bash
#
# ai/install.sh
#   Link the shared instructions (AGENTS.md) and the skills into Pi, Claude Code,
#   Codex and OpenCode, and install the npm packages the Pi extensions need.
#   The skills are kept outside this repo, in ~/.local/share/ai-skills.
#   Safe to run again.

set -euo pipefail
shopt -s nullglob

here=$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)
skills="$HOME/.local/share/ai-skills"
pi="$HOME/.pi/agent" claude="$HOME/.claude" codex="$HOME/.codex" shared="$HOME/.agents/skills"

# link <source> <target>: a real file or folder already at the target is left alone.
link() {
    if [[ -e "$2" && ! -L "$2" ]]; then
        echo "kept     $2 (not a link)"
        return
    fi
    mkdir -p "$(dirname "$2")"
    ln -sfn "$1" "$2"
}

link "$here/AGENTS.md" "$pi/AGENTS.md"
link "$here/AGENTS.md" "$claude/CLAUDE.md"
link "$here/AGENTS.md" "$codex/AGENTS.md"

# Pi extensions with a package.json: install their packages once.
for manifest in "${here%/*}"/pi/.pi/agent/extensions/*/package.json; do
    [[ -d "${manifest%/*}/node_modules" ]] && continue
    npm ci --ignore-scripts --no-audit --no-fund --prefix "${manifest%/*}" \
        || echo "note     packages not installed for ${manifest%/*}: run this again once npm works"
done

if [[ ! -d "$skills" ]]; then
    echo "Instructions linked. No skills in $skills yet: put them there and run this again."
    exit 0
fi

for skill in "$skills"/skills/*/; do          # shared by Pi, Claude Code and Codex
    for dir in "$shared" "$claude/skills" "$pi/skills"; do
        link "${skill%/}" "$dir/$(basename "$skill")"
    done
done
for skill in "$skills"/pi/skills/*/; do       # Pi only
    link "${skill%/}" "$pi/skills/$(basename "$skill")"
done
# Impeccable ships one build per CLI.
link "$skills/impeccable/codex/skills/impeccable"  "$shared/impeccable"
link "$skills/impeccable/claude/skills/impeccable" "$claude/skills/impeccable"
link "$skills/impeccable/pi/skills/impeccable"     "$pi/skills/impeccable"
for agent in "$skills"/impeccable/claude/agents/*.md; do
    link "$agent" "$claude/agents/$(basename "$agent")"
done
link "$skills/opencode/skills" "$HOME/.config/opencode/skills"

# Pi also reads ~/.agents/skills, where the Codex build of Impeccable sits.
# This setting keeps Pi on its own build.
if [[ ! -e "$pi/settings.json" ]]; then
    echo '{ "skills": ["-~/.agents/skills/impeccable/SKILL.md"] }' > "$pi/settings.json"
elif ! grep -q 'agents/skills/impeccable' "$pi/settings.json"; then
    echo "note     add \"-~/.agents/skills/impeccable/SKILL.md\" to \"skills\" in $pi/settings.json"
fi

echo "Linked. Reload Pi, restart Claude Code and Codex."

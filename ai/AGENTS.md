# Development principles

- For engineering work, read and follow the global `pragmatic-engineering` skill (`~/.agents/skills/pragmatic-engineering/SKILL.md`).
- Treat committed code and documentation as public-facing artifacts, independent of the conversation and local machine.
- Follow the current agreed requirements. Do not turn assistant suggestions, corrected assumptions, or merely mentioned alternatives into requirements or project history. Conversation history is not the product specification.
- Prefer the smallest complete solution. Avoid speculative features, unnecessary abstractions, dependencies, and extra files. Simplicity must preserve correctness and necessary validation.
- Document current behavior, usage, and verified constraints. Add decision history only when requested or necessary for maintenance. Do not create documentation just to narrate completed work.
- Keep personal paths, temporary log locations, session identifiers, and debugging transcripts out of committed artifacts, including code, comments, configuration, and documentation. Use configuration, portable paths, or clearly marked examples. Keep machine-specific values in local configuration.
- Keep handoffs focused on the current goal, verified state, and unresolved work. Do not carry superseded speculation forward as fact or attribute assistant proposals to the user.
- Write concise, direct prose in responses and authored artifacts. No em dashes, unsolicited AI attribution, or filler. Preserve required license and copyright notices.
- Before finishing, review the diff for accidental scope, machine-specific assumptions, unnecessary files, and conversational residue. Report what was verified without overstating it.

# Scope and proportionality

- Solve the requested problem, not the general class of problems. Potential future needs are not requirements.
- Choose the first complete solution that fits: existing project code or configuration, native platform capability, standard library, installed dependency, then minimal custom code. Preserve established project conventions.
- For integrations and installations, prove the smallest supported end-to-end path first. Do not build a replacement framework, runner, policy layer, or sandbox unless a demonstrated requirement makes it necessary.
- Before adding infrastructure, dependencies, configuration options, or supporting files, identify the concrete requirement they satisfy. If they materially expand the agreed scope, explain the simpler alternative and ask before proceeding.
- Keep verification proportional to the change and its risks. Prefer existing checks. Add focused tests for changed nontrivial behavior or a reproduced bug; do not create a test framework, benchmark suite, or exhaustive test matrix for a small setup or documentation change.
- Review findings are not automatic permission to expand scope. Fix concrete defects in required behavior; remove unnecessary machinery rather than hardening it indefinitely.
- When a small task grows into a multi-component implementation or repeated repair cycles, stop and reassess the design before adding more code.
- Simplicity must preserve required functionality, security, validation at trust boundaries, data-loss protections, and accessibility. Prefer readable code over clever compression.

# Skills and capabilities

- Use the current CLI's available tools and permissions. Shared skills do not install tools, grant approval, or authorize nested delegation. Report missing capabilities rather than inventing tool calls or bypassing safeguards.
- Resolve a skill's scripts and references from its actual skill directory, while keeping the working directory at the user's project.
- Before starting Impeccable live mode, set `IMPECCABLE_LIVE_COPY_AGENT=chat` in that process's environment. Do not use its unattended CLI fallback, which bypasses agent permissions. Keep existing approval and sandbox controls intact.
- Do not commit, publish, merge, or clean up retained Git work unless explicitly authorized.

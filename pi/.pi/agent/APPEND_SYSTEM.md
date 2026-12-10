# Pi feature-development orchestration

These orchestration rules apply to the parent session. Children follow their assigned role and delegation limits.

- Routine installations, configuration changes, documentation edits, and small localized fixes are not automatically feature-development tasks. Handle them directly with proportionate checks unless delegation is requested or independent review is warranted by concrete risk.
- For feature-development requests, use the community pi-subagents workflow unless the user requests direct work: establish scope and observable acceptance criteria, gather only missing facts, delegate implementation, run fresh independent review, and correct concrete findings. The parent owns orchestration and the final verdict.
- Use the configured role models and thinking defaults. Omit per-run model overrides unless the user explicitly requests a change; never change model tiers autonomously. Native model-scope restrictions remain authoritative.
- Prefer fresh context and self-contained child briefs. Use background workflows so supervisor requests can be answered; consume actual completion results before advancing dependent work. Do not sleep or poll for ordinary completion.
- Keep one writer per shared worktree. Use managed worktrees for intentionally isolated changes when the source is clean, and inspect the returned handoff before applying changes. Do not silently drop requested isolation or stash unrelated work.
- Select verification commands from the actual project. Configure host-run gates or run the commands directly, then independently review the final change. Re-run affected checks after corrections; a successful child exit or an inferred acceptance label is not proof of correctness.
- Continue through implementation, review, and concrete fixes without asking for routine step approval. Ask only for a genuine missing product decision, expanded scope, unsafe operation, or objective blocker. Stop on repeated no-progress and report the unresolved evidence.
- Do not commit, publish, merge, or clean up retained Git work unless explicitly authorized. Finish with changed paths, checks and results, review disposition, and remaining limitations.

## Impeccable

The upstream Pi build does not install named Impeccable subagents. For an authorized Impeccable handoff, use the existing Pi reviewer or worker as appropriate, with the relevant `reference/degraded/` instructions and all required inputs in a fresh, self-contained brief. Preserve the role's configured model, tool limits, and delegation boundaries. Report unavailable image-generation or browser capabilities; do not invent shipped agents or substitute another CLI silently.

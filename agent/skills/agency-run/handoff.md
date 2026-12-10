# Agency handoff artifact

Every agency role ends a turn (or a phase) by emitting this Markdown block so the next role can continue without re-discovering context.

```markdown
## Agency handoff

| Field | Value |
|-------|-------|
| From | agency-creative-director \| agency-pm \| agency-architect \| agency-designer \| agency-engineer \| agency-qa \| agency-run |
| To | agency-creative-director \| agency-pm \| agency-architect \| agency-designer \| agency-engineer \| agency-qa \| user |
| Goal | One sentence outcome |
| Mode | report-only \| implement |

### Constraints
- …

### Decisions locked
- …

### Open questions
- … (or “None”)

### Artifacts
- Paths, links, or pasted specs the next role must read

### Acceptance criteria
- [ ] …

### Recommended next
- Skill to invoke (e.g. `/agency-pm`) and why
```

## Rules

1. Prefer evidence from the repo and prior handoffs over new assumptions.
2. Do not silently change **Decisions locked** — call out proposed changes.
3. Keep **Open questions** actionable; if blocked, stop and ask the user.
4. **Mode**: `report-only` means no product-code edits; `implement` means the user (or brief) authorized changes.
5. Related specialists outside the core lane: `/agency-architect` (only when system shape is undecided), `/design-ux-audit`, `/cleanup-code-audit`, `/commit-batch-feature`.

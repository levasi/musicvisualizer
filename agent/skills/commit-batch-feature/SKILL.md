---
name: commit-batch-feature
description: Inspect uncommitted work, split it into logical atomic commits per
  Conventional Commits 1.0.0 (https://www.conventionalcommits.org/en/v1.0.0/),
  preview them, then commit and push after confirmation. Scans for secrets/junk
  first, avoids unsafe main/master pushes, and handles upstream setup. Use when
  the user asks to batch commits, split changes into feature commits,
  commit-and-push cleanly, or organize a messy working tree.
---
# Commit batch feature

Turn a messy working tree into several small, reviewable commits — then push safely. **Preview first; mutate only after confirmation** (unless the user explicitly said `auto-commit and push`).

## Non-negotiables

- Never update git config.
- Never use `--force` / `--force-with-lease` unless the user explicitly asks.
- Never skip hooks (`--no-verify`, `--no-gpg-sign`) unless the user explicitly asks.
- Never use interactive git UIs that need a TTY (`git add -i`, `git rebase -i`). Prefer file-level staging; use patch staging only when non-interactive/safe in this environment.
- Do not commit secrets, credentials, or obvious junk.
- Do not create empty commits.
- Prefer new commits over `--amend` (amend only if the user asks **and** the usual amend safety conditions hold: HEAD is yours, not pushed, or hook-only file touch-up after a successful commit you just made).

## 1. Inspect

Run in parallel:

```bash
git status
git diff
git diff --cached
git log -8 --oneline
git branch -vv
git rev-parse --abbrev-ref HEAD
```

Also list **untracked** files (`git status -u`) and skim their contents when relevant (especially anything that looks like config, env, or credentials).

Note:

- Staged vs unstaged vs untracked
- Current branch and upstream tracking
- Whether the branch is ahead/behind remote
- Repo commit-message style from recent log (match tone/type vocabulary when reasonable)

If there are **no** changes, stop and say so.

## 2. Secret & junk gate (before any `git add`)

Scan status, diffs, and untracked paths for high-risk material. **Block or exclude** by default; warn clearly in the preview.

### Always exclude / refuse to stage

| Pattern / signal | Action |
|------------------|--------|
| `.env`, `.env.*`, `*.pem`, `*.p12`, `id_rsa`, `id_ed25519`, `*.keystore` | Exclude; warn |
| `credentials.json`, `service-account*.json`, `*secret*`, `*credential*` (content-dependent) | Exclude unless clearly a fake/fixture the user confirms |
| Diff hunks with `API_KEY=`, `TOKEN=`, `PASSWORD=`, `PRIVATE KEY`, `Bearer ` + long token, AWS-like keys | Exclude file or hunk; warn |
| Real auth material in source (hardcoded secrets) | Do not commit; tell the user to rotate if it may already be leaked |

### Warn and default-exclude (ask if unsure)

| Pattern | Action |
|---------|--------|
| `console.log` / `debugger` / `print(` debug leftovers in non-test code | Warn; exclude from commit unless user wants them |
| Build artifacts: `dist/`, `build/`, `.next/`, `coverage/`, `*.map`, compiled binaries | Exclude |
| OS junk: `.DS_Store`, `Thumbs.db` | Exclude |
| Huge binaries / accidental dumps / `*.log` | Exclude; warn on size |
| Lockfile-only churn with no dependency intent | Either group with the dependency change or call out separately |

### Improvements to apply while scanning

- Check **untracked** files, not only diffs — secrets often appear as new files.
- If a secret-like string appears in a **test fixture** or **documented example**, call it out as Low risk and ask; do not silently commit high-entropy tokens.
- If `.gitignore` should have caught something, mention adding an ignore rule as a follow-up (separate tiny commit if the user wants).
- Never print full secret values in chat; redact in the preview (`sk-…REDACTED`).

**Do not stage anything until this gate is done** and exclusions are listed in the preview.

## 3. Logical grouping

Split the remaining changes into **atomic batches** — one feature, fix, or concern per commit.

### Grouping rules

1. **Keep together:** implementation + styles + tests + types + snapshots for the *same* feature/fix.
2. **Split apart:** unrelated features, refactors vs behavior changes, chore/tooling vs product code, dependency bumps vs app logic.
3. **Lockfiles:** commit with the `package.json` / manifest change that caused them — never alone unless that *is* the change.
4. **Generated code:** with the generator/source change that produced it.
5. Prefer **fewer clear commits** over microscopic noise, but never mix two user-visible concerns.

### Staging strategy

- Default: **file-level** `git add -- path1 path2` per batch.
- If one file mixes unrelated concerns:
  - Prefer splitting only when you can do it **safely and non-interactively** (e.g. clear separate hunks you can apply with a patch file, or ask the user to split).
  - If patch staging is unsafe/unavailable, **keep the file in the batch that owns most of its change** and note the entanglement in the preview — do not invent a broken partial stage.
- Unstage stray files between batches (`git restore --staged` / `git reset HEAD -- <path>`) so each commit contains only that batch.
- After each commit, re-check `git status` before staging the next batch.

## 4. Conventional Commit messages

Follow [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/). Structure every message as:

```
<type>[optional scope][optional !]: <description>

[optional body]

[optional footer(s)]
```

### Spec rules (required)

- Prefix with a **type** (noun), then optional **scope** in parentheses, optional **`!`**, then **`: `** and a **description**.
- Use **`feat`** for a new feature; **`fix`** for a bug fix.
- **Scope** (optional): a noun for the area of the codebase, e.g. `feat(parser):`.
- **Description**: short summary immediately after `: `; prefer imperative, ≤ **72** chars on the subject line.
- **Body** (optional): MUST start one blank line after the description; free-form paragraphs OK. Prefer concise bullets for *what* and *why*.
- **Footers** (optional): one blank line after the body. Each footer is `Token: value` or `Token #value` (git-trailer style). Tokens use `-` instead of spaces (e.g. `Reviewed-by`, `Refs`), except **`BREAKING CHANGE`** (uppercase; `BREAKING-CHANGE` is synonymous).
- **Breaking changes**: mark with `!` before `:` (e.g. `feat(api)!: …`) and/or a `BREAKING CHANGE: <description>` footer. A breaking change MAY appear on any type (`feat`, `fix`, `chore`, …).
- Types other than `feat` / `fix` are allowed. Prefer the common set: `build`, `chore`, `ci`, `docs`, `style`, `refactor`, `perf`, `test` (and `revert` when reverting). Prefer **lowercase** types for consistency.
- If a change fits more than one type, **split into multiple commits** (same as logical grouping).
- Match the repo’s recent type vocabulary when it already follows the spec.

### SemVer mapping (when relevant)

| Commit signal | Typical SemVer |
|---------------|----------------|
| `fix` | PATCH |
| `feat` | MINOR |
| `BREAKING CHANGE` or `!` | MAJOR |

### Examples

```
feat(checkout): add guest cart merge on login

- Merge anonymous cart lines into the user cart after auth
- Prefer server quantity when the same SKU exists on both sides
- Cover conflict cases with unit tests
```

```
feat(api)!: remove legacy v1 cart endpoint

BREAKING CHANGE: clients must call /v2/cart; /v1/cart returns 410
```

```
fix: prevent racing of requests

Introduce a request id and dismiss stale responses.

Refs: #123
```

```
revert: undo guest cart merge on login

Refs: 918cb15
```

Always pass the message via HEREDOC:

```bash
git commit -m "$(cat <<'EOF'
feat(checkout): add guest cart merge on login

- Merge anonymous cart lines into the user cart after auth
- Prefer server quantity when the same SKU exists on both sides
- Cover conflict cases with unit tests

EOF
)"
```

## 5. Dry-run preview (required)

Before any `git commit` / `git push`, show a preview and **wait** (unless the user already said `auto-commit and push`).

Preview must include:

1. Branch name + warning if `main` / `master` (or repo default protected branch)
2. Secret/junk findings and what will be **excluded**
3. Ordered list of batches:
   - Commit subject + full body
   - Files (and note any partial-file limitation)
4. Push plan: remote, upstream existence, pull/rebase need

### Confirmation (clickable)

After the Markdown preview in the **same turn**, confirm with **`AskQuestion`** when that tool is available. Do **not** make a typed `Reply yes / all…` line the primary CTA when `AskQuestion` works.

- Prompt (short): `Proceed with these commit batches?`
- Single-select only; one `AskQuestion` per message
- Map answers: `Commit all` ≡ yes/all; `Commit all and push` ≡ yes and push; `Something else (I will type it)` ≡ subset, message edits, or cancel (user types next)

**When push was not requested:**

1. `Commit all` (recommended)
2. `Commit all and push`
3. `Something else (I will type it)`

**When push is already in the plan** (user asked to push, but not `auto-commit and push`):

1. `Commit all and push` (recommended)
2. `Commit all (no push)`
3. `Something else (I will type it)`

If `AskQuestion` is **unavailable**, fall back to one short prose line asking for `yes` / `all`, `yes and push`, a subset, or message edits.

Still **wait** for the answer before any `git commit` / `git push`. Do not start committing in the same turn as the first preview unless auto-mode was requested.

## 6. Execute commits

After confirmation (or in auto-mode):

For each batch, in order:

1. Stage only that batch’s paths
2. `git commit` with the HEREDOC message
3. If a **pre-commit hook fails**: fix the issue, stage the fix into the same batch when appropriate, and create a **new** commit attempt — do not `--amend` unless amend safety rules are fully met
4. `git status` — confirm the batch landed cleanly before the next

## 7. Safe push

Only push when the user asked to push, or said `auto-commit and push`.

1. Re-read branch: warn again if pushing to `main` / `master` without explicit OK.
2. If upstream exists and local is **behind**: `git pull --rebase` (or the repo’s standard sync). If rebase conflicts, stop, report, and do not push.
3. If **no upstream**: `git push -u origin <branch>`.
4. Otherwise: `git push`.
5. Never force-push unless explicitly requested.
6. After push: show `git status` and the new remote tracking summary.

If the user only wanted commits, stop after commits and say the branch is ready to push.

## 8. Workflow checklist

```
Batch commit progress:
- [ ] Inspect status/diff/log/branch
- [ ] Secret & junk gate (exclude + redact warnings)
- [ ] Propose logical batches + messages
- [ ] Dry-run preview → AskQuestion confirm (or prose fallback / auto mode)
- [ ] Commit batches sequentially
- [ ] Push safely (if requested)
- [ ] Final status
```

## 9. Edge cases

| Situation | Do this |
|-----------|---------|
| Mixed staged leftovers from earlier work | Reset staging intentionally; rebuild batch staging from the plan |
| Detached HEAD | Stop; ask for a branch |
| Merge/rebase in progress | Stop; do not interleave feature commits |
| Submodules dirty | Call out; do not silently commit submodule pointer changes |
| Only ignore-rule or secret removal needed | Offer a dedicated `chore`/`fix` commit first |
| User changes mind mid-way | Stop after the last successful commit; show remaining uncommitted files |

## 10. Tone

Be direct in the preview: clear batch titles, file lists, and redacted warnings. Prefer **AskQuestion** clickable buttons for confirmation. Accept typed replies (`yes`, `all`, `yes and push`, `1 and 3 only`, message edits) as equivalent if the user types instead of clicking.

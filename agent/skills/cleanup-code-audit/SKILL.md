---
name: cleanup-code-audit
description: Audit a codebase (or a user-specified path) for dead code, unused
  exports/symbols, duplication, and high-value refactors. Produces a structured
  Markdown report with paths, line numbers, confidence, and suggestions.
  Report-only by default; ask before any delete or edit. Use when the user asks
  for a cleanup audit, dead-code scan, unused import/export hunt, duplication
  review, or refactor opportunities.
---
# Cleanup code audit

Report-only by default. Never delete or edit files unless the user explicitly confirms a specific change after seeing the report.

## 1. Scope

1. If the user named a file or directory, audit that path as the **primary focus**, but still search the **whole repo** when checking whether a symbol/file is unused.
2. If no path is given, audit the whole repository.
3. Confirm (or state) exclusions before scanning. Default excludes:

```
node_modules/, dist/, build/, .next/, .nuxt/, .output/, coverage/,
.turbo/, .cache/, vendor/, *.min.js, *.bundle.js, generated/ lockfiles
```

4. Infer stack from the repo (TypeScript, React, Vue, Svelte, Next, Nuxt, etc.) and apply the matching entry-point and usage rules below.
5. Ask once if anything is unclear: path scope, languages to include, or whether generated code should be ignored. Do not block on optional preferences—use defaults.

## 2. Workflow

Copy and track:

```
Audit progress:
- [ ] Scope + excludes confirmed
- [ ] Inventory entry points and public surfaces
- [ ] Dead code pass
- [ ] Unused symbol/export pass (whole-repo verification)
- [ ] Duplication pass
- [ ] Complexity / refactor pass
- [ ] Deduplicate findings + assign confidence
- [ ] Emit Markdown report
- [ ] Await user confirmation before any fix
```

Work in that order. Prefer evidence from the repo over guesses. Use search, AST-aware tools, and existing project scripts when available; do not invent tool output.

### Preferred tooling (use what fits; skip what is missing)

| Goal | Prefer |
|------|--------|
| Text/structure search | ripgrep / workspace search |
| TS/JS unused exports & files | `knip`, `ts-prune`, `unimported` if configured or quickly runnable |
| Lint unused locals/imports | project ESLint / Biome / oxlint rules already in the repo |
| Complexity signals | large functions, deep nesting, repeated conditionals via read + search |
| Duplication | search for shared literals, near-identical blocks, copy-pasted helpers |

If a tool is not installed and cannot be run without invasive setup, fall back to careful search + file reads and mark confidence lower.

## 3. Inventory first

Before flagging “unused”, build a short mental (or listed) inventory of **live surfaces**:

- App/package entry points (`main`, `bin`, `exports` in package.json, frameworks’ `app/`, `pages/`, `src/main.*`)
- Route files, layouts, middleware, server actions, API handlers
- Dynamic import paths and lazy routes (string literals, template path segments)
- Dependency injection / registry maps / plugin lists
- Templates, MDX, CMS-driven component name maps
- Tests, stories, fixtures, Playwright/Cypress selectors that import production code
- CSS/SCSS modules and class names referenced only from styles or `className` maps
- CLI scripts, codegen configs, ESLint configs that import local modules
- Re-exports through barrels (`index.ts`) — trace through them; do not treat a barrel-only reference as unused without checking consumers of the barrel

Never flag a symbol as unused until you have searched for **all plausible reference forms**: direct import, re-export, dynamic `import()`, `require()`, string-based route/component registries, test-only usage, and framework file-based routing (filename = URL).

## 4. Category rules

### A. Dead code

Look for:

- Unreachable branches (`if (false)`, impossible `else`, returns/throws that make later statements dead)
- Large commented-out code blocks (not short clarifying comments)
- Orphaned files never imported/linked from any live surface
- Unused imports
- Unused local variables / private helpers only referenced by dead code

**Do not flag** without checking:

- Feature flags / env-gated branches that are intentionally live in another environment
- Exhaustiveness `default` / `never` branches
- Framework lifecycle files that are loaded by convention, not imports

### B. Unused functions, methods, components, types, exports

For each candidate:

1. Search the whole repo (respecting excludes).
2. Trace barrels and re-exports.
3. Check dynamic and string-based references.
4. Check tests and stories — usage only in tests is **not** dead; report as `Test-only` if production usage is absent and that distinction helps.
5. Check framework routing and config entry points.

Only flag after that verification. Prefer **exported** unused surfaces and **orphaned files** over noisy private locals unless locals are clearly abandoned.

### C. Duplicated code

Flag when extraction would clearly reduce risk or churn:

- Near-identical functions/components with minor literal differences
- Copy-pasted blocks (≥ ~8–10 meaningful lines) across files
- Repeated data-shape mapping, validation, or fetch/error handling

Skip trivial duplication (one-liners, obvious framework boilerplate) unless it is widespread enough to justify a shared helper.

### D. High-value refactoring

Focus on changes that improve clarity or safety, not style nits:

- Overly long functions / components (e.g. hundreds of lines or many responsibilities)
- Deep nesting (repeated pyramid conditionals)
- Repeated conditionals that should be a named predicate, map, or strategy
- Unclear abstractions (wrong layer, god helpers, props drilling that obscures ownership)
- Types that lie (optional everything, `any` at boundaries) when they block safe cleanup

Each item needs a **concrete** suggestion (what to extract, where it might live, what behavior must stay).

## 5. Confidence

| Level | When to use |
|-------|-------------|
| **High** | No references found after whole-repo search including dynamic/routes/tests/barrels; or clearly unreachable with proof |
| **Medium** | Likely unused/duplicated but dynamic/string/registry usage cannot be fully ruled out; or duplication is approximate |
| **Low** | Heuristic only (size, smell, naming); needs human judgment before any removal |

If unsure, lower confidence — never raise it to justify a delete.

## 6. Report format

Output a single Markdown report. Use this structure:

```markdown
# Cleanup code audit

- **Scope:** <path or repository root>
- **Stack notes:** <brief>
- **Excludes:** <patterns>
- **Summary:** <N> findings (High: n, Medium: n, Low: n)

## Dead code

### <short title>
- **Path:** `path/to/file.ts:12` (or `:12-40` for ranges)
- **Confidence:** High | Medium | Low
- **Evidence:** <why this is dead / how verified>
- **Suggestion:** <concrete next step; do not delete yet>

## Unused symbols & exports

...

## Duplicated code

...

## High-value refactors

...

## Deferred / needs confirmation

- Items that look risky, framework-magic, or public API (list briefly)

## Suggested fix order

1. High-confidence safe deletes (imports, clearly orphaned internals)
2. Extractions for duplication
3. Refactors that unlock further cleanup
4. Anything public / ambiguous — only with explicit approval
```

Rules for the report:

- Group by the four categories above.
- Every finding: path, line (or range), confidence, evidence, suggestion.
- Sort within each category by confidence (High → Low), then by expected impact.
- No drive-by style comments. No “maybe clean up naming” unless it blocks understanding of a listed issue.
- End by asking whether to apply any **specific** fixes; do not start editing in the same turn as the first report unless the user already ordered fixes.

## 7. After the report

1. Wait for confirmation.
2. Only implement the items the user approves.
3. Prefer smallest safe diffs: remove unused imports first, then dead privates, then orphans, then extractions.
4. Re-run a quick search for each removed symbol to ensure no missed reference.
5. If the user asks to “fix all High”, still list what you will touch and get a yes before modifying files.

## 8. Anti-false-positive checklist

Before marking unused/dead, confirm you did **not** miss:

- [ ] Dynamic `import()` / `require()` / `React.lazy`
- [ ] File-based routes / layouts / middleware naming conventions
- [ ] Barrel re-exports and package `exports` maps
- [ ] Tests, stories, e2e, fixtures
- [ ] Config, scripts, codegen, plugins
- [ ] CSS modules / Tailwind `@apply` / styled factories referencing the symbol indirectly
- [ ] Public API of a library package in this repo (treat removals as breaking unless user accepts)

## 9. Tone of suggestions

Be specific and minimal:

- Good: “Delete unused import `foo` from `bar.ts:3` — no references outside this file.”
- Good: “Extract shared `formatCurrency` from `A.tsx:40-58` and `B.tsx:22-40` into `lib/money.ts`.”
- Bad: “Consider cleaning this up sometime.”

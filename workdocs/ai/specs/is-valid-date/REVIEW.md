# REVIEW: BUG-14-12-2026-01 isValidDate accepts Invalid Date

- **Diff under review:** `695b0e4..7aa396e` (5 files, +194/-3), branch `DECAF-899_improvements`
- **Base:** 695b0e4
- **Sources checked:** `workdocs/ai/specs/is-valid-date/REPORT.md`, `workdocs/ai/artifacts/.history/BUG-14-12-2026-01-is-valid-date-accepts-invalid-date.md`, `workdocs/ai/artifacts/TICKET-31-12-2026-01-parsedate-silently-returns-invalid-date.md`
- **Skill:** `code-reviewer` (universal + typescript rules) + Quality Gate scripts

## Code index

Code index: `codegraph_explore "isValidDate parseDate dateFromFormat callers"` -> project not indexed (`no .codegraph/ directory`); fell back to grep over `src`, `tests`, `workdocs`.

Caller audit (grep over `src`): `isValidDate` has exactly one internal caller, `parseDate` at `src/utils/dates.ts:401` (the final `else if` branch, reachable only for a cross-realm Date or a spoofed `[object Date]` tag, since `v instanceof Date` catches local Dates at line 387). `DateValidator.hasErrors` does not use `isValidDate`; it uses `Number.isNaN(value.getDate())` (`src/validation/Validators/DateValidator.ts:72-76`), already correct. `src/utils/index.ts:3` re-exports `dates.ts`; `isValidDate` is a public root export.

## Diff review

- `src/utils/dates.ts:247-253` — `!Number.isNaN(date)` -> `!Number.isNaN(date.getTime())`. Correct root-cause fix: `Number.isNaN` does not coerce, so the old check was always `true` for any Date object; `getTime()` returns the time value (NaN for Invalid Date). Verified standalone: old expression prints `true` for `new Date("not-a-date")`, new prints `false`; `new Date("2026-01-15")` still true.
- `src/utils/dates.ts:236-243` — JSDoc updated in place to describe the time-value check, Invalid Date rejection and truthy/falsy return. Matches the new behaviour. No stale doc comments left on the changed symbol.
- `tests/unit/date-validation.test.ts:93-109` — new `isValidDate` describe block: Invalid Date -> false (the regression test; fails on 695b0e4, passes at HEAD), valid Date -> true, non-Date inputs (string, 0, {}, true, null, undefined) -> falsy. Good value; `toBeFalsy` for `0`/`null`/`undefined` correctly pins the retained pre-existing truthiness behaviour instead of asserting `false`.
- `workdocs/ai/artifacts/.history/BUG-14-12-2026-01-...md` — moved to `.history/` in the same change, frontmatter `resolution: fixed`, per the artifact's closing instruction.
- `workdocs/ai/artifacts/TICKET-31-12-2026-01-parsedate-silently-returns-invalid-date.md` — accurate description of the deferred `parseDate`/`dateFromFormat` silent Invalid Date behaviour; verified against source (`dateFromFormat` fallback `return new Date(date)` at `src/utils/dates.ts:93` and `:116`; `parseDate` `instanceof Date` branch at `src/utils/dates.ts:387`; `formatDate` on an Invalid Date yields `NaN/NaN/NaN`).
- `workdocs/ai/specs/is-valid-date/REPORT.md` — complete: base commit, what changed, failed-before/passed-after proof, all gate results, flagged decisions, documented symbols, token report.
- Stale documentation sweep: `isValidDate` appears nowhere in `workdocs/*.md`, `workdocs/confluence/`, `README.md` or any generated doc outside the spec/artifact files. `tests/fixtures/dates-legacy.ts` keeps the old implementation on purpose (frozen compatibility oracle for `tests/unit/date-cache.test.ts`, which compares only `formatDate`/`parseDate`); correctly left untouched.

## Secrets & sensitive data

Diff, `REPORT.md`, both artifact files and `evidence/` (none present) scanned: no credentials, tokens, keys, connection strings, infrastructure details or PII. The only match for keyword patterns is the `## Tokens` heading of `REPORT.md` (token-count report). `node_modules` symlinks are untracked and not part of the diff. Clean.

## Gates (rerun at HEAD 7aa396e)

| Gate | Command | Result |
|---|---|---|
| Lint | `npm run lint` | exit 0, no findings |
| Build | `npm run build` | exit 0 (`Scripts built successfully.`); pre-existing warnings: `@decaf-ts/decoration` unresolved by Rollup and `ModelBuilder.ts -> ListAttributeBuilder.ts` cycle |
| Tests | `npm run test:all` | 45/45 suites, 517 passed, 6 skipped, 523 total |
| Circular deps | `npm run test:circular` | exit 0; pre-existing cycle `src/model/Builder/ModelBuilder.ts -> src/model/Builder/ListAttributeBuilder.ts` |
| Coverage | `npm run coverage` | exit 0, 45/45 suites; `src/utils/dates.ts` 94.44% stmts / 95.8% lines; no tracked file dirtied (`git status --porcelain` empty before and after; `workdocs/reports/data/*` and `dist` are gitignored) |

## Quality Gate Scoring (supporting evidence)

- `pr_analyzer.py --base 695b0e4 --head HEAD`: complexity 1 (Simple), 0 critical/high; 2 medium heuristic hits, both on the markdown bug report (`console` verbatim repro command, `any` in the quoted old signature) — false positives.
- `code_quality_checker.py src/utils/dates.ts`: score 67 (D) from structural heuristics on pre-existing long functions (`compileDateParser`, `formatDate`, etc.) — unchanged by this diff, note only.
- `review_report_generator.py`: 90/100, APPROVE.

## Findings

### Blocker

None.

### Major

None.

### Minor / notes

1. **`src/utils/dates.ts:251` — `date.getTime()` throws for a spoofed Date tag.** An object with `[Symbol.toStringTag] = "Date"` (or a Proxy over a Date with a throwing `getTime` trap) passes the `[object Date]` check and then throws `TypeError` instead of returning falsy. Only reachable through `parseDate` with an untrusted object passed from untyped JS or a direct public call; not a practical trigger, and `isValidDate`'s contract already assumed a Date-tagged object is a Date. No change required; a `typeof date.getTime !== "function"` guard would close it if ever needed.
2. **`workdocs/ai/artifacts/TICKET-31-12-2026-01-...md:17`** cites `parseDate` (`src/utils/dates.ts:386-394`) for the `instanceof Date` branch; actual lines are 387-395 (function at 382). Cosmetic line-reference offset; the behaviour described is accurate.
3. **Archived BUG file line references** (`src/utils/dates.ts:177`, `:284-317`, `:303`) reflect the pre-fix line numbers and do not match the current file (247, 382, 401). Expected for a frozen historical artifact; no action.
4. **`src/utils/dates.ts:401-406` uncovered (coverage)** — pre-existing cross-realm `isValidDate(v)` fallback in `parseDate`; not touched by this change.
5. **`isValidDate` returns falsy non-booleans** (`0`, `null`, `undefined`) despite `boolean` return type. Pre-existing behaviour deliberately preserved (flagged in REPORT.md); the JSDoc now says truthy/falsy, which is accurate. Changing it to strict `false` would be a separate behaviour change.

## Note on node_modules symlinks

`node_modules/@decaf-ts/{decoration,utils,logging,for-testing}` are symlinks into `../ui-decorators/node_modules/@decaf-ts/`. Versions behind the symlinks match `package-lock.json` exactly (`decoration` 1.0.1-0, `utils` 2.3.1-0, `logging` 1.0.1-0, `for-testing` 1.4.1-0). They are untracked and are not part of the diff. Effect on the gate results: none that changes the verdict — all suites run against the lockfile-pinned versions. Residual risk: Node resolves symlinks by realpath, so transitive dependencies of those four packages resolve from the `ui-decorators` tree rather than this repo; a duplicate-instance issue there could theoretically be masked. For a pure `Date` predicate change and a passing 45-suite run, this does not affect the review outcome. A clean `npm ci` should be run in CI to confirm independently.

## Verdict

VERDICT: APPROVED

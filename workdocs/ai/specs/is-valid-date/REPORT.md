# REPORT: BUG-14-12-2026-01 isValidDate accepts Invalid Date

**Base commit:** 695b0e4
**Branch:** DECAF-899_improvements
**Date:** 2026-12-31

## Code index

Code index: not used — treating a single known symbol at a known location (src/utils/dates.ts:isValidDate); located by grep over src, tests and workdocs.

## What changed

- `src/utils/dates.ts` — `isValidDate` now checks `!Number.isNaN(date.getTime())` instead of `!Number.isNaN(date)` (the old check never coerced the Date object, so it was always true). JSDoc of `isValidDate` updated to describe the time-value check, Invalid Date rejection and truthy/falsy return.
- `tests/unit/date-validation.test.ts` — added `isValidDate` describe block: Invalid Date -> false, valid Date -> true, non-Date inputs (string, 0, object, boolean, null, undefined) -> falsy.
- `workdocs/ai/artifacts/.history/BUG-14-12-2026-01-is-valid-date-accepts-invalid-date.md` — bug closed as `fixed` and moved to `.history/` with `close_artifact.py`.
- `workdocs/ai/artifacts/TICKET-31-12-2026-01-parsedate-silently-returns-invalid-date.md` — new ticket for the deferred `parseDate` / `dateFromFormat` silent Invalid Date behaviour (behaviour intentionally unchanged).
- Docs: no stale documentation mentions of `isValidDate` found in `workdocs/*.md`, `workdocs/confluence/` or `README.md` (generated README untouched).

## Proofs / gates

### Failing test without the fix (one line temporarily reverted, then restored)

```
  ● Date Integration › Date utils › isValidDate › rejects an Invalid Date

    expect(received).toBe(expected) // Object.is equality

    Expected: false
    Received: true

      93 |     describe("isValidDate", () => {
      94 |       it("rejects an Invalid Date", () => {
    > 95 |         expect(isValidDate(new Date("not-a-date"))).toBe(false);
         |                                                     ^
      96 |       });

Test Suites: 1 failed, 1 total
Tests:       1 failed, 23 passed, 24 total
```

### Target test with the fix

```
Test Suites: 1 passed, 1 total
Tests:       24 passed, 24 total
```

### `npm run lint`

Exit 0. `eslint .` no findings.

### `npm run build`

Exit 0. `BuildScripts.patchFiles - Patching @decaf-ts/decorator-validation 1.26.3-0 module in dist...` / `Scripts built successfully.` (Rollup warns `@decaf-ts/decoration` could not be resolved and a circular dependency exists in `src/model/Builder` — both pre-existing and unrelated to this change.)

### `npm run test:all`

```
Test Suites: 45 passed, 45 total
Tests:       6 skipped, 517 passed, 523 total
```

### `npm run test:circular`

Exit 0. Pre-existing cycle reported: `src/model/Builder/ModelBuilder.ts -> src/model/Builder/ListAttributeBuilder.ts` (unrelated to dates).

## Difficulties and flagged decisions

- DECISION FLAGGED FOR REVIEW: node_modules dependency state repaired via local symlinks instead of an npm install (forbidden by the task) — installed `@decaf-ts/decoration` 0.19.2 / `@decaf-ts/utils` 1.11.1 / `@decaf-ts/logging` 0.26.3 were stale versus `package-lock.json` (1.0.1-0 / 2.3.1-0 / 1.0.1-0) and `@decaf-ts/for-testing` 1.4.1-0 was missing, so no test could run or even load. Replaced with symlinks to the matching versions already present in the sibling checkout `../ui-decorators/node_modules/@decaf-ts/`; original stale dirs kept in `node_modules/@decaf-ts/.stale/`. No network access, no package install; node_modules is untracked.
- DECISION FLAGGED FOR REVIEW: kept the existing truthiness of `isValidDate` for falsy non-Date inputs (returns `null`/`undefined`/`0` as before, not strictly `false`) — minimal change per the artifact ("non-Date falsy"); tests assert `toBeFalsy` for those inputs.
- JSDoc `@return` wording changed to "Truthy ... falsy otherwise" to match the actual return value.

## Documented symbols

- `isValidDate` (`src/utils/dates.ts`) — JSDoc updated.

## Tokens

- implementer: not available (harness exposes no input/output token counts).

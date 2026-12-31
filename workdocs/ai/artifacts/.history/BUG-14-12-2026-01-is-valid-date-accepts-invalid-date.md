---
author: claude/fable-5
session: unknown (finding delivered via ai-memory page prompts/decorator-validation-isvaliddate-bug.md, page_id 01a27650-6dc4-7ea2-afd2-025391dd5f29)
date: 2026-12-14
resolved_by: "claude/neutron"
resolved_session: "49665fd0-3971-48c8-9652-7ec7680312a8"
resolved_at: "2026-12-31"
resolution: "fixed"
---

# BUG: isValidDate accepts Invalid Date

## What was being done

On 2026-12-14, while investigating BUG-14-12-2026-04 in the @decaf-ts/for-angular repo (published version 1.26.1, `lib/esm/utils/dates.js:217-221`), it was found that the published `@decaf-ts/decorator-validation` `isValidDate` returns `true` for an Invalid Date. This report was distilled from that finding and verified against this repository's source.

## Symptom and evidence

- `isValidDate` is defined at `src/utils/dates.ts:177` (function body lines 177-183):

  ```ts
  export function isValidDate(date: any): boolean {
    return (
      date &&
      Object.prototype.toString.call(date) === "[object Date]" &&
      !Number.isNaN(date)
    );
  }
  ```

- Root cause: `Number.isNaN` does NOT coerce its argument to a number, so when `date` is a Date object the last check is always `!Number.isNaN(<object>)` = `true`. The NaN check never tests the date's time value.
- Repro (verified against the published package in the for-angular consumer):
  `node -e "const dv=require('@decaf-ts/decorator-validation');console.log(dv.isValidDate(new Date('not-a-date')))"` prints `true`; expected falsy.
  In this repo the direct repro cannot run without a build (`lib/` absent), but the exact expression reproduced standalone prints `true`:
  `node -e "const d=new Date('not-a-date'); console.log(Boolean(d && Object.prototype.toString.call(d)==='[object Date]' && !Number.isNaN(d)))"`
- Internal impact, `parseDate` (`src/utils/dates.ts:284-317`): its fallback check at `src/utils/dates.ts:303` uses `isValidDate(v)`, so an Invalid Date passes as valid there too. Verified reading the source: an actual Invalid Date (instanceof Date) is captured earlier by the `v instanceof Date` branch at line 289, so line 303 is unreachable for real Dates — but the predicate bug is the same and the 303 branch would take the identical path if reached. What that path does: `formatDate` on an Invalid Date yields the string `NaN/NaN/NaN`; `dateFromFormat`'s regex fails to match, and at `src/utils/dates.ts:94` it falls back to `return new Date(date)` — an Invalid Date — WITHOUT throwing. So the try/catch at lines 292-297 never fires and `parseDate` returns a silent Invalid Date (wrapped by `bindDateToString`) instead of raising the intended "Could not convert date" error. Related defect to decide on when fixing: even with a corrected `isValidDate`, the instanceof-Date branch at line 289 still returns that silent Invalid Date because `dateFromFormat` (`src/utils/dates.ts:94`) returns `new Date(date)` instead of throwing on a failed match.

## Suggested fix

Change the NaN check to `!Number.isNaN(date.getTime())`. Add unit tests covering: an Invalid Date returns false, a valid Date returns true, non-Date inputs return false. Release a patch version; consumers (@decaf-ts/for-angular, affected through 1.26.1) bump the dependency and drop their local `seedDate` workaround. Decide separately whether `parseDate`/`dateFromFormat` (`src/utils/dates.ts:94`) should throw instead of silently returning an Invalid Date.

## Risk

Repo-wide grep (src, excluding node_modules/lib/dist) found exactly one internal caller: `src/utils/dates.ts:303` (the `parseDate` fallback). `isValidDate` is a public export, so external consumers calling it directly and relying on the buggy truthy result for Invalid Dates will start receiving `false` after the fix; those call sites must be audited by their owners.

## Closing instruction

The agent that resolves this MUST move this file to `workdocs/ai/artifacts/.history/` in the same change that completes it; in a team-mode session the orchestrator's closing commit does it, after the reviewer approves.

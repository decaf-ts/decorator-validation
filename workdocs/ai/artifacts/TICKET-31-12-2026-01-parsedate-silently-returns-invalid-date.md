---
author: claude/neutron
session: 49665fd0-3971-48c8-9652-7ec7680312a8
date: 2026-12-31
---

# TICKET: parseDate silently returns an Invalid Date on unparseable input

## What was being done

On 2026-12-31, while fixing BUG-14-12-2026-01 (`isValidDate` accepted an Invalid Date),
the artifact was read in full. It raises a separate, deliberately deferred defect:
`parseDate` / `dateFromFormat` (`src/utils/dates.ts`) return a silent Invalid Date instead
of throwing when the input cannot be converted to the requested format.

## What is missing

Error signalling on failed date conversion.

- `dateFromFormat` (`src/utils/dates.ts:93`) falls back to `return new Date(date)` when the
  format regex does not match (and at `src/utils/dates.ts:116` when a short month name does
  not resolve). For an unparseable input this yields an Invalid Date with no error.
- `parseDate` (`src/utils/dates.ts:386-394`, the `v instanceof Date` branch) formats the
  input with `formatDate` and parses it back with `dateFromFormat`. `formatDate` on an
  Invalid Date yields `NaN/NaN/NaN`, the regex fails to match, `dateFromFormat` returns
  `new Date("NaN/NaN/NaN")` (Invalid Date) without throwing, so the try/catch that should
  raise `"Could not convert date ... to format: ..."` never fires.
- Result: `parseDate(format, new Date("not-a-date"))` returns an Invalid Date (wrapped by
  `bindDateToString`) instead of raising the intended conversion error.

The bug fix for BUG-14-12-2026-01 only corrected the `isValidDate` predicate; the behaviour
above was intentionally left unchanged because changing it alters public error semantics.

## Suggested fix / starting point

Decide whether `dateFromFormat` should throw on a failed match (and propagate through
`parseDate`'s existing try/catch) or whether `parseDate` should validate the parsed result
and throw its existing conversion error. Cover Invalid Date inputs, mismatched formats and
unknown short month names with unit tests in `tests/unit/date-validation.test.ts`.

## Closing instruction

The agent that resolves this MUST move this file to `workdocs/ai/artifacts/.history/` in the same change that completes it; in a team-mode session the orchestrator's closing commit does it, after the reviewer approves.

# Specs

One spec per feature in `docs/specs/<slug>.md`. Start as `Status: draft`; set `Status: ready` only after approval; set `Status: done` only when the `ACCEPT:` command exits 0.

```markdown
# <title>

Status: draft
Tracker: none

## Problem

<1-2 sentences>

## Outcome

<observable when true>

## Decided

- <decisions>
- Exemplar: <pattern> -> <file>

## Non-goals

- <out of scope>

## Constraints

- <stack, files, invariants>

## Tasks

- [ ] <small verifiable task>

## Verify

ACCEPT: <one shell command exiting 0 when outcome is true>
Also: <extra checks>

## Open questions

- (none)
```

Rules: at most 5 tasks; one `ACCEPT:` line at column 0; oracle tests stay read-only unless a spec clause changes them; keep the decision trail in `docs/decisions.md` and repeated mistakes in `docs/mistakes.md`. Current workspace gate: `sh verify.sh` (wrapper `bash scripts/accept.sh`).

---
id: TASK-1
title: In-browser RV32I assembler for an editable program pane
status: To Do
assignee: []
created_date: '2026-09-12T04:36:00Z'
updated_date: '2026-12-05T12:16:24Z'
labels: []
dependencies: []
ordinal: 1000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The Godbolt feature deferred from v1: a small RV32I assembler in TypeScript (labels, the standard pseudo-instructions) so visitors can write their own program in the source pane and run it on both tracks without a C toolchain.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Assembly text round-trips through the existing decoder and formatCanonical
- [ ] #2 Errors point at the offending line
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Archived by audit 2026-12-05: never started. The TASK-6 redesign made RISC-V programs one input among many, and visitors can already feed their own text, hex or a file (site/src/components/Machine.astro, imageFromHex/imageFromText in site/src/app/main.ts). Reopen if an editable assembly pane for the silicon comparison is wanted again.
<!-- SECTION:NOTES:END -->

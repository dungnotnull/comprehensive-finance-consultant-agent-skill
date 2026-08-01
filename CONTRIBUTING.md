# Contributing

Thank you for interest in the Finance Consultant Skill. This document describes how to contribute.

## Development setup
```bash
npm install
npm run typecheck   # strict, zero-error gate
npm run build
npm test            # formula unit tests + integration validation
npm run diagnostics # pre-flight health check
```

## Code standards
- **TypeScript strict mode**; no `any` in new code, no unused symbols, strict null checks.
- **No placeholders**: every function is fully implemented; no TODO/FIXME/stub code.
- **Determinism first**: financial math lives in `src/tools/financial/formulas.ts` as pure functions; LLM never invents numbers (metrics are force-merged from validated tools).
- **Schema-validated I/O**: tools declare and enforce JSON Schema on input and output; domain objects are Zod-validated.
- **Graceful degradation**: any new agent/tool path must have a deterministic fallback so the skill never hard-fails on LLM unavailability.

## Adding a tool
1. Implement a `ToolDefinition` in `src/tools/financial/`.
2. Declare `inputSchema`/`outputSchema` (JSON Schema) and set `deterministic`.
3. Add it to `FINANCIAL_TOOLS` and, if applicable, an advisor's `allowedTools`.

## Adding an advisor
1. Implement `AdvisorAgent` with `id === \`${category}-advisor\``.
2. Provide `buildSystemPrompt` + a deterministic fallback via `synthesizeFallback`.
3. Register in `buildSkill()`; the registry self-check (`agents.validate()`) enforces category/id consistency.

## Research grounding
- Add new citations to both `RESEARCH-PAPER-KNOWLEDGE-BRAIN.md` and `src/research/citations.ts`.
- Recommendations reference papers via `citation:<key>` in the `references` array.
- Verify citation accuracy against primary sources before merging.

## Tests
- Add/extend `tests/formulas.test.mjs` for pure math changes.
- Extend `scripts/validate-skill.js` for registry/tool/engine behavior.
- All tests must be offline-deterministic (no network).

## Pull request checklist
- [ ] `npm run typecheck` passes.
- [ ] `npm run build` passes.
- [ ] `npm test` passes.
- [ ] `npm run diagnostics` reports `ok`.
- [ ] No new TODOs/placeholders; new behavior has a deterministic fallback.
- [ ] New heuristics are grounded with `citation:<key>` references.
- [ ] Updated `CHANGELOG.md`.

## License
By contributing you agree your contributions are licensed MIT.

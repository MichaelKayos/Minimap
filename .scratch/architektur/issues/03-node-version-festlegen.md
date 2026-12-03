# 03: Node-Version festlegen (Arbeitspaket 0.2)

**What to build:** Die Node-Version steht in `engines` in `package.json` und in `.nvmrc`. Heute ist sie nirgends festgelegt, `npm ci` scheitert mit Node 22 an der Lock-Datei ohne klaren Hinweis (siehe „Geprüfter Ist-Zustand“ im [Review](../../../docs/review/review.md)). Bezug: [Plan](../../../docs/review/spec.md), Phase 0, Arbeitspaket 0.2.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `engines` in `package.json` und `.nvmrc` nennen dieselbe Node-Version (24)
- [ ] `npm ci` mit falscher Version bricht mit klarer Meldung ab

## Comments

---
stage: verify
---

# 48: Coding-Aufträge im Verlauf prüfen

**What to build:** Ergänze den bestehenden Codeverlauf um kompakte Auftragsansicht, Belegsprünge und Zeilenkommentar. Nutze vorhandene Freigabe- und Reviewpfade.

**Type:** task

**Blocked by:** 46

**Status:** needs-triage

Plan: [E6, Q81](../../agent-driven-interactions/specs/entscheidungen.md) · [Auftrag N48](../../agent-driven-interactions/specs/uebergabe.md#chat-48) · [Chat und Composer](../../agent-driven-interactions/specs/chatverlauf.md) · [Abnahme](../../agent-driven-interactions/specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Gleichartige Aktionen sind gruppiert. Fehler, betroffene Datei, Stand, Unterauftrag und konkrete Reproduktionsschritte bleiben erreichbar. Eine erneute Prüfung bewahrt den ersten Befund.
- [ ] Code, Diff und Testausgabe bieten Sprache, Kopieren, Dateipfad, Zeile und Sprung in das vorhandene Review. Die Git-Basis bleibt sichtbar. Ein fehlender Build gilt nicht als bestanden.
- [x] Eine simulierte Freigabe und eine echte Prüfkarte bleiben technisch getrennt. Nur die aktive Anfrage mit Ziel, Argumenten und Reichweite ist einmalig beantwortbar.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: K3 `NativeDecision.vue:15` (nur `pending[0]`); `NativeDecision.test.ts` (Ordner, Befehl, Reichweite, `answer` genau einmal), `NativeBlockCode.test.ts` „Simulierte Freigabe im Verlauf“ und `native-block-render.test.ts:40` (Nachbau ohne Bedienelemente). Reichweite nur schwach geprüft. K1 offen (Nutzerentscheidung 21.12.): Gruppen, Fehler, Datei und bewahrter erster Befund sind belegt (`native-timeline.ts:136,156`, `native-timeline.node.test.ts`, `NativeExploration.test.ts`), aber einen Unterauftrag gibt es nicht (`native-values.ts:43` kennt nur command/file/read/other); Folgeticket 92-unterauftraege-aktivitaet. K2 offen (Nutzerentscheidung 21.12.): Diff, Testausgabe, Git-Basis, Sprung ins Review und fehlender Exit-Code kommen aus echten Werkzeugereignissen und sind belegt (`NativeActivity.test.ts`, `native-review-targets.node.test.ts`, `NativeReview.test.ts`; ohne Exit-Code „abgeschlossen · Kein bestätigter Exit-Code“, nicht bestanden), der Codeblock (`NativeBlockCode.vue`) aber nur aus `kind: 'block'`, das kein Adapter erzeugt; Folgeticket 91-anbieter-block-ereignisse. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.

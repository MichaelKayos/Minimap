---
stage: verify
---

# 49: Quellen und Daten im Gespräch erkunden

**What to build:** Rendere Daten und Quellen im Gespräch. Teste sortierbare Tabelle, Diagrammalternative und Zeilenbezug am Pilotdatensatz.

**Type:** task

**Blocked by:** 46

**Status:** needs-triage

Plan: [E6, Q81](../../agent-driven-interactions/specs/entscheidungen.md) · [Auftrag N49](../../agent-driven-interactions/specs/uebergabe.md#chat-49) · [Chat und Composer](../../agent-driven-interactions/specs/chatverlauf.md) · [Abnahme](../../agent-driven-interactions/specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Sortierbare Tabelle und Diagramm zeigen dieselben Werte mit Einheit und Herkunft. Tastaturbedienung erreicht den Beleg, die Referenz im Composer und den geprüften Exportumfang.
- [ ] Die ausgewählte Zeile referenziert die konkrete Quelle. Der CSV-Export enthält nur den angezeigten Umfang.
- [ ] Bei fehlender Quelle oder abweichender Revision bleibt die Zuordnung als ungeprüft erkennbar.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Im Renderer ist alles belegt: K1 `NativeBlockData.test.ts:22,52,74,102` (gleiche Werte mit Einheit und Herkunft in Tabelle und Diagramm, Sortierung, Fokus auf Beleg und Exportlink, Umfang per `aria-describedby`; Tastatur nur über Fokusführung, kein keydown-Test, Ankunft der Referenz im Composer nur über den bestehenden Zitatweg); K2 `NativeBlockData.test.ts:74,102` (Zeile → pilot.csv mit Revision; CSV nur 20 von 45 angezeigten Zeilen); K3 `NativeBlockData.test.ts:92`, `native-data-view.node.test.ts:134,150` („Ungeprüft · andere Revision“, „Ungeprüft · Quelle fehlt“). Alle drei Kriterien bleiben trotzdem offen (Nutzerentscheidung 21.12.): Datenblöcke kommen nur als `kind: 'block'`, und kein Adapter unter `src/main` erzeugt sie; ein Nutzer sieht die Datensicht heute nie. Folgeticket 91-anbieter-block-ereignisse. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.

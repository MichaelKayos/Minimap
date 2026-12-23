---
stage: verify
---

# 07: Session und zentrale Übersicht verbinden

**What to build:** Baue den Ribbon-Eintrag Entscheidungen und die durchsuchbare Liste mit Status-, Zeit- und Sessionfilter. Prüfe Zähler und Fokus an Testdaten für alle drei Zwecke.

**Type:** task

**Blocked by:** 05

**Status:** needs-triage

Plan: [Q79, Q7–9, Q11, Q51–52, Q59–60, Q81](../specs/entscheidungen.md) · [Auftrag 07](../specs/uebergabe.md#auftrag-07) · [Bedienkonzept](../specs/bedienung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Ribbon zählt offene Entscheidungen ohne Informationen. Liste filtert nach Zeit, Session und Status und durchsucht Titel. Favoriten lassen sich lösen.
- [ ] Aktive Session ohne Eingabe öffnet die Seite. Hintergrund, Texteingabe und andere Statusgründe bleiben ungestört.
- [ ] Quiz und Bericht öffnen aus der Liste und der richtigen Session. Nur eine ausdrücklich verknüpfte offene Entscheidung erhöht den Zähler, auch bei mehreren Ansichten.
- [x] Die Übersicht zeigt nur eine Liste. „Komponenten“ bleibt unten im Sidepanel. Ein Wechsel zwischen Liste und Testseite bewahrt Entwurf und Rücksprung.
- [x] Ein Tastaturtest öffnet die nächste ausstehende Entscheidung. Bei Texteingabe oder Eingabekomposition bleibt das Kürzel inaktiv. Eine neu eintreffende Seite stiehlt keinen Fokus.
- [x] Die UI-Kataloge und Komponententests verwenden Entscheidungen / Decisions und Komponenten / Components. Der technische Bereichsname bleibt unverändert.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: (1) Zähler `openDecisions` in `src/renderer/src/interactions/decision-list.ts`, Filter Zeit/Session/Status und Titelsuche, Test `tests/unit/renderer/src/interactions/decision-list.node.test.ts` und `DecisionsList.test.ts`; Favoriten lösen in `DecisionsLibrary.test.ts` („heftet aus dem Kopf an und löst wieder“). (4) `DecisionsList.test.ts`: einzige Liste, „Komponenten“ unten, Wechsel zu den Komponenten und zurück behält Frage und Entwurf. (5) `tests/unit/renderer/src/composables/use-decision-entry.test.ts`: Kürzel öffnet die nächste, inaktiv bei Texteingabe, leerem Feld (B14, Q60), Terminal und Komposition; neue Frage nimmt keinen Fokus; E2E `jobs/02-sehen-wo-ich-gebraucht-werde/entscheidungen-finden.e2e.mjs`. (6) Kataloge `src/shared/i18n/de|en/interactions.ts` (Entscheidungen/Decisions, Komponenten/Components), Komponententest prüft das Wort. Abweichungen: Strg+Umschalt+K geht in Terminal-Sessions an das Terminal (R2). Offen: Kriterium 2 ist durch die Nutzerentscheidung Q97 ersetzt: Die App wechselt nie von selbst zur Seite „Entscheidungen“, auch nicht im nativen Chat; der Test pinnt das neue Verhalten (Seite bleibt zu, nur der Zähler steigt). Kriterium 3 nur teilweise: Quiz und Bericht öffnen aus der Liste und führen zur Session (`DecisionsList.test.ts`), zählen nicht; eine ausdrücklich mit Quiz oder Bericht verknüpfte Entscheidung gibt es nicht (B20, Schema und Produktentscheidung fehlen). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
- 2026-12-21, Nachtrag: Der „Ribbon-Eintrag“ aus Kriterium 1 ist nach Q88 der Knopf „Entscheidungen · n offen“ über dem Raster der Sessions; einen eigenen Eintrag im Ribbon gibt es bewusst nicht. Die Live-Prüfung bestätigt den Zähler am Knopf.

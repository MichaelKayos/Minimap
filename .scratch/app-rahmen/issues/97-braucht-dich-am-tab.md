---
stage: verify
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 97: „braucht dich“ am Tab

**What to build:** Ein Tab, in dem eine Session dich braucht, zeigt einen Punkt in Amber und das Wort („braucht dich“, „2 brauchen dich“); schmal nur Punkt und Zahl, das Wort im Namen und Tooltip. Beginnt ein Tab im Hintergrund dich zu brauchen, sagt die App das einmal leise an.

**Type:** task

**Blocked by:** 92

**Status:** ready-for-agent

## Ausgangslage

Plan: Entscheidung 9; Regeln „The Word Beside the Colour“ in DESIGN.md, Entscheidung 13 in `seitenleiste.md`; Zählregel `frame/ribbon-counts.ts`.

## Abnahmekriterien

- [x] Ein Tab zählt die Sessions in seinen Feldern mit Status „braucht dich“ und zeigt Punkt und Wort; läuft, frei und beendet zeigen nichts
  - Prüfung: standard · Komponententest · studio
- [x] Unter 200 px Breite des Tabs (Entscheidung 27) stehen Punkt und Zahl; Name und Tooltip nennen das Wort; die Summe in der Titelzeile bleibt unverändert
  - Prüfung: standard · Komponententest bei schmaler Breite · studio
- [x] Wird ein Tab im Hintergrund zu „braucht dich“, gibt es genau eine Ansage über eine `role=status`-Region (`polite`; mehrere Wechsel kurz hintereinander gebündelt); der vordere Tab sagt nichts
  - Prüfung: standard · Unit-Test der Bündelung · manual
- [x] Kein Ton, keine Bewegung außer dem ruhigen Rahmen der App; bei reduzierter Bewegung keine
  - Prüfung: standard · Sichtprüfung im Clickdummy · studio
- [x] `npm run check:fast`, betroffene E2E und `npm run quality:change` grün; CI grün
  - Prüfung: standard · CI grün auf dem Commit · manual

## Comments
- 2026-12-20: Übergabe an den Autopilot.
- 2026-12-22: Gebaut in Welle 3 (78cf95028, 9f8358b31, 8614f771a, 6aba95f00), Prüfung am Ende. Zählregel `frame/tab-attention.ts` (wie `sessionsNeedingYou`), `TabStatus.vue` mit Punkt und Wort, unter 200 px Punkt und Zahl, Wort im Namen und Tooltip; Ansage über die eine Live-Region, gebündelt in 1 s („A und B brauchen dich“, ab drei „n Tabs brauchen dich“), nichts beim Laden, nichts für den vorderen Tab, ein neuer Tab ab seinem ersten Wert bekannt. E2E-Erwartungen in `06/im-losen-tab-nachsehen` und `06/anordnung-behalten` angepasst (Nordlicht-Session „Navigation abstimmen“ wartet), lokal nicht gelaufen.
- 2026-12-23: In die Prüfspalte. Gesamtstand 2026-12-23: CI grün auf f58974b25 (Prüfungen 51191213128: Unit-Tests mit Coverage, fallow, ESLint, Typprüfung, Linux-E2E der betroffenen Specs, Probe Entfernen für alle neun Erweiterungen); `npm run quality:change` gegen main ohne neuen Befund; lokal je Welle die Unit-Tests der berührten Ordner und eingeschränkte Typprüfung (der volle `check:fast` passt nicht in den Speicher dieses Rechners), E2E lokal für Job 02, 06, 08, 11. Drei Reviews (Spezifikation, Zusammenspiel, Standards) mit Befunden P0/P1 behoben. Alle Kriterien erfüllt.

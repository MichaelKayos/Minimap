# 63: Feedback, Prüfnachweis und neue Fassung verbinden

**What to build:** Verbinde die bestätigten Studio-Hinweise und die erneute Prüfung mit einer expliziten Übernahme der neuen Fassung.

**Type:** task

**Blocked by:** 62, 17

**Status:** needs-triage

Plan: [Q18–21, Q30, Q34, Q46, E13, Q86](../specs/entscheidungen.md) · [Dev-Browser](../specs/dev-browser.md) · [Auftrag 63](../specs/uebergabe.md#auftrag-63) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang

Nutze die Versionslogik aus 17 und die freigegebene Prüfkopie aus 62. Dateien ändert nur der bereits berechtigte Entwicklungsweg. dev_refresh prüft eine Kandidatenfassung. Keine eigene Schreibschnittstelle und kein automatisches Überschreiben des Nutzerentwurfs.

[Prüfbericht](../../../src/main/studio/tool-report.ts) · [Freigaben](../../../src/main/studio/check-approvals.ts) · [Renderer-Store](../../../src/renderer/src/stores/studio-check.ts)

## Nachweis

[Berichtstests](../../../tests/unit/main/studio/tool-report.test.ts) · [Store-Tests](../../../tests/unit/renderer/src/stores/studio-check.test.ts) · [Referenzablauf](../specs/mcp/dev-browser-check.mjs)

Die bestehenden Tests um die folgenden Fälle erweitern. Nur isolierte Fixtures und Test-Provider verwenden. Der [Referenzlauf](../specs/dev-browser.md#referenzprüfung-und-produktabnahme) veranschaulicht das Verhalten. Der Produktcode importiert nichts aus .scratch.

## Abnahmekriterien

- [ ] Nur gesendete Hinweise sind per Cursor abrufbar. Fassung, Ansicht, Anker und Breite bleiben zugeordnet. Ein wiederholter Abruf führt zu keiner doppelten Verarbeitung.
- [ ] Ein E2E-Test trennt Nutzereingaben und Testzustand. dev_refresh zeigt die neue Fassung im Prüftab und bewahrt die Nutzeransicht bis zur bestätigten Übernahme.
- [ ] Bei ungültiger Fassung bleibt die letzte gültige Ansicht nutzbar. Das Ergebnis nennt die tatsächlich geprüfte Version, die Prüfung und offene Grenzen.
- [ ] Ein Test erzeugt 21 abgesendete Hinweise und einen ungesendeten Entwurf. Auf after=0 folgen 20 Hinweise, danach genau einer. Dieselbe Seite liefert beim erneuten Abruf dieselben IDs. Eine fremde Bindung sieht keinen Hinweis.
- [ ] Bei Ablehnung, Ladefehler, konkurrierendem Versionswechsel oder Widerruf vor Veröffentlichung bleiben die Nutzeransicht und ihre Eingaben erhalten. Eine nicht mehr eindeutige Markierung wird als ungeklärt angezeigt.

## Comments

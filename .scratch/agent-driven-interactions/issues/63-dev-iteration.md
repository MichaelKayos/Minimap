---
stage: verify
---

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

- [x] Nur gesendete Hinweise sind per Cursor abrufbar. Fassung, Ansicht, Anker und Breite bleiben zugeordnet. Ein wiederholter Abruf führt zu keiner doppelten Verarbeitung.
- [x] Ein E2E-Test trennt Nutzereingaben und Testzustand. dev_refresh zeigt die neue Fassung im Prüftab und bewahrt die Nutzeransicht bis zur bestätigten Übernahme.
- [ ] Bei ungültiger Fassung bleibt die letzte gültige Ansicht nutzbar. Das Ergebnis nennt die tatsächlich geprüfte Version, die Prüfung und offene Grenzen.
- [x] Ein Test erzeugt 21 abgesendete Hinweise und einen ungesendeten Entwurf. Auf after=0 folgen 20 Hinweise, danach genau einer. Dieselbe Seite liefert beim erneuten Abruf dieselben IDs. Eine fremde Bindung sieht keinen Hinweis.
- [ ] Bei Ablehnung, Ladefehler, konkurrierendem Versionswechsel oder Widerruf vor Veröffentlichung bleiben die Nutzeransicht und ihre Eingaben erhalten. Eine nicht mehr eindeutige Markierung wird als ungeklärt angezeigt.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `tests/unit/main/studio/dev-feedback.test.ts:99`, `:116`. 2 E2E `tests/e2e/jobs/17-produkte-im-studio-entwickeln/dev-browser-fassung.e2e.mjs:85-150` mit nachgebautem Agenten (A3, 2b96fb2fa, 1886d71d9): Eingabe bleibt in der Nutzeransicht, Fassung 2 im Prüftab, Übernahme erst nach Rückfrage. 4 `dev-feedback.test.ts:99`, `:146`. Offen: 3 ungültige Fassung, geprüfte Version und Grenzen belegt (`dev-refresh.test.ts:82`, `tool-report.test.ts:93`, A8 behoben in df1e62034), aber A9 offen: unter einer Bindung gilt Fassung 1 ohne dev_refresh als geprüft (`src/main/studio/dev-browser.ts:197`, Produktfrage Q34), und A10 offen: Lücke zwischen Bestätigung im Hauptprozess und Neuladen im Renderer (`src/renderer/src/stores/studio-dev.ts:78-85`). 5 erster Satz belegt (`dev-refresh.test.ts:82-128`); eine nicht mehr eindeutige Markierung als „ungeklärt“ zeigen ist nicht gebaut, `src/shared/studio/dev-feedback.ts:70`, `:82` setzt „ungeklärt“ nur ohne Ziel oder bei neuerem Format (Tests c99d593c3 decken nur das ab). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.

- 2026-12-21, Nachtrag: Kriterium 5 weiter offen, Produktfrage. Belegt ist zusätzlich: Eine Markierung, die nach der Übernahme im neuen Dokument mehrere Elemente trifft, steht in der Nutzeransicht als „mehrdeutig“ ohne Marker (Wiederfinden aus design-studio/19, `tests/unit/renderer/src/components/studio/StudioNotesColumn.test.ts:252`). Offen ist, wo „ungeklärt“ gelten soll: Der Hinweis an den Agenten (`dev_feedback`) steht laut `src/main/studio/dev-feedback.ts` ab dem ersten Abruf fest, mit dem Anker seiner Fassung; ein späteres „ungeklärt“ dort widerspräche dieser Regel, und das Wort in der Nutzeransicht ist „mehrdeutig“.

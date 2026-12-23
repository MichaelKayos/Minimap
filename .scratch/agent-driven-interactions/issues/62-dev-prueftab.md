---
stage: verify
---

# 62: Prüfaktionen und Widerruf ans Studio-Gateway binden

**What to build:** Ergänze die bestehende Studio-Prüfung um Textfelder, Auswahllisten, Scrollen und Viewportwechsel. Binde Ref, Sitzung und Dokumentstand an jeden Aufruf.

**Type:** task

**Blocked by:** 61

**Status:** needs-triage

Plan: [Q30–32, Q39, Q72, E13, Q86](../specs/entscheidungen.md) · [Dev-Browser](../specs/dev-browser.md) · [Auftrag 62](../specs/uebergabe.md#auftrag-62) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang

Baue auf der Bindung aus 61 auf. Erweitere Werkzeugliste, Valibot-Eingaben, Rechtezuordnung und Browserausführung gemeinsam. Erhalte bestehende Studio-Werkzeuge und Antwortformen. Rückmeldungen und neue Fassungen gehören zu 63.

[Prüfvertrag](../../../src/shared/studio/check-tab.ts) · [Freigaben](../../../src/main/studio/check-approvals.ts) · [Gateway](../../../src/main/studio/tool-gateway.ts) · [Prüfausführung](../../../src/main/browser/check-run.ts)

## Nachweis

[Vertragstests](../../../tests/unit/shared/studio/check-tab.test.ts) · [Freigabetests](../../../tests/unit/main/studio/check-approvals.test.ts) · [Browserprüfungen](../../../tests/unit/main/browser/check-run.test.ts)

Die bestehenden Tests um die folgenden Fälle erweitern. Nur isolierte Fixtures und Test-Provider verwenden. Der [Referenzlauf](../specs/dev-browser.md#referenzprüfung-und-produktabnahme) veranschaulicht das Verhalten. Der Produktcode importiert nichts aus .scratch.

## Abnahmekriterien

- [x] Nur beobachten erlaubt keine Eingaben. Lesen und testen gilt maximal 15 Minuten. Der Host verweigert alte Verweise nach Änderungen und alte Grants nach Widerruf.
- [x] Tests belegen, dass Passwörter, fremde Seiten, Nutzeransicht und echte Entscheidungen nicht angesprochen werden. Die Testaufnahme enthält nur den Prüftab.
- [x] Verbindungsende, Ablauf, Widerruf und Tabverlust sind getestet. Bereits gestartete Aktionen können keine neue Berechtigung erben.
- [x] Eine datengetriebene Testmatrix prüft check_fill, check_select, check_scroll und dev_resize ohne Freigabe, mit observe und mit test einschließlich der dokumentierten Eingabegrenzen und mehrdeutiger Ziele.
- [x] Mit Testuhr und verzögertem Browser-Port sind Ablauf nach 15 Minuten, Widerruf zwischen Prüfung und Ausführung sowie neue Dokumentgeneration reproduzierbar. Verspätete Ergebnisse werden weder ausgeliefert noch einem neueren Lauf zugeordnet.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `tests/unit/main/studio/check-approvals.test.ts:194`, `:227`, `:249`, `:259`, `:327`. 3 Tabelle Ablauf, Widerruf, Verbindungsende, Tabverlust, keine geerbte Berechtigung (`check-approvals.test.ts:271-292`; I10 behoben). 4 Matrix vier Werkzeuge × ohne/observe/test mit Grenzen und mehrdeutigen Zielen (`check-approvals.test.ts:162-194`, `tests/unit/shared/studio/check-tab.test.ts:72`, `guest-control-page.test.ts:43`). 5 Testuhr und verzögerter Port, verspätete Ergebnisse, neue Dokumentgeneration (`check-approvals.test.ts:292`, `:310`, `:327`, `check-run.test.ts:142`). Offen: 2 Passwort, fremde Seite, Nutzeransicht und Aufnahme nur des Prüftabs sind belegt (`tests/unit/main/browser/check-run.test.ts:52`, `:117`, `:159`); dass echte Entscheidungen (Antworten, Freigaben) nicht angesprochen werden, prüft kein Test, nur dass `recordCheck` ausbleibt (`check-approvals.test.ts:218`). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.

- 2026-12-21, Nachtrag: Kriterium 2 erfüllt (Klick auf „Freigeben“, Antworttext und Auswahl im Prüftab erreichen weder report_result noch den Auftragsbeleg und ändern die Freigabe nicht: `tests/unit/main/studio/check-decisions.test.ts:38`).

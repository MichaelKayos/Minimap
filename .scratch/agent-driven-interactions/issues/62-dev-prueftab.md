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

- [ ] Nur beobachten erlaubt keine Eingaben. Lesen und testen gilt maximal 15 Minuten. Der Host verweigert alte Verweise nach Änderungen und alte Grants nach Widerruf.
- [ ] Tests belegen, dass Passwörter, fremde Seiten, Nutzeransicht und echte Entscheidungen nicht angesprochen werden. Die Testaufnahme enthält nur den Prüftab.
- [ ] Verbindungsende, Ablauf, Widerruf und Tabverlust sind getestet. Bereits gestartete Aktionen können keine neue Berechtigung erben.
- [ ] Eine datengetriebene Testmatrix prüft check_fill, check_select, check_scroll und dev_resize ohne Freigabe, mit observe und mit test einschließlich der dokumentierten Eingabegrenzen und mehrdeutiger Ziele.
- [ ] Mit Testuhr und verzögertem Browser-Port sind Ablauf nach 15 Minuten, Widerruf zwischen Prüfung und Ausführung sowie neue Dokumentgeneration reproduzierbar. Verspätete Ergebnisse werden weder ausgeliefert noch einem neueren Lauf zugeordnet.

## Comments

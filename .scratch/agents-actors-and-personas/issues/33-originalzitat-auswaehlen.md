---
stage: verify
---

# 33: Ein ausgewähltes Interviewzitat bewusst ergänzen

**What to build:** Einen markierten Teil einer Interviewaussage samt Zielversion prüfen und ausdrücklich ins Feedback übernehmen.

**Type:** task

**Blocked by:** 32

**Status:** ready-for-agent

Plan: [Research im Studio](../specs/research-im-studio.md) · [Entscheidungen](../spec.md) A7, A8 · R4, R5, R6 · [Klickweg](../prototype/akteure/clickdummy.html#notizen)

Der Clickdummy zeigt die Quelle. Für den neuen Auswahldialog ist R5 maßgeblich. Den Übergabeweg aus Ticket 32 wiederverwenden.

**Früher:** `design-studio/33`

## Abnahmekriterien

- [x] Die Aktion ist nur bei einer nicht leeren Textauswahl innerhalb einer einzelnen Interviewnotiz verfügbar. Leerzeichen, Beobachtungen und simulierte Aussagen ergeben kein Originalzitat.
- [x] Die Vorschau nennt Zielidee und Version, zeigt genau den gewählten Wortlaut und macht sichtbar, dass dieser bei späterer Freigabe an den Anbieter gelangt und mit der Version im Projekt gespeichert wird.
- [x] Abbrechen ändert nichts. Bestätigen ergänzt den Ausschnitt ohne Nachbartext, Quellenkürzel oder Persona-Daten im editierbaren Feedback und sendet nichts.
- [x] Bei geänderter Quelle, gewechseltem Ziel oder zu wenig Platz wird keine veraltete oder gekürzte Auswahl übernommen. Die bisherige Eingabe bleibt erhalten.
- [x] Vor dem Senden kann die Person das Zitat löschen. Ein Test belegt, dass dann weder Anfrage noch neue Versionsdatei den entfernten Text enthalten.
- [x] Ein zweiter Test verwendet einen Ausschnitt mit Umlaut und Zeilenumbruch zwischen eindeutigen Markern. Nur der bestätigte Ausschnitt erreicht das freigegebene Feedback. Der Originaleintrag bleibt lokal und unverändert.

## Comments

15.12.2026 · Übergabe an den Autopilot nach Prüfung von Umfang, Abhängigkeiten und Abnahmekriterien. Referenz für den Entwurf ist der Clickdummy bei `a092c22d9`.

15.12.2026 · `097ead54b`, `deaea9099`. 25 gezielte Tests bestanden. · gebaut in Welle 4, Prüfung am Ende.

15.12.2026 · `73ed11381` erhält Rand-Leerraum und Zeilenumbrüche bis zur gespeicherten Version. `babe7e3a7` und `bd66cbc75` trennen Testdaten und schließen die eigenen Tabs. Zusammen mit 71, 72 und 76 bestanden beide Fälle 77. Im vollständigen Lauf blieb die ausgewählte Version im ersten Zitatfall während der zehnsekündigen Wartezeit deaktiviert. Der Fall mit dem entfernten Zitat bestand.

Gesamtprüfung nach der Integration von PR #65. `npm run quality:change -- --base 6c1711875` bestand mit geschätzten CRAP-Werten. `npm run check` scheiterte lokal im Testschritt.

```text
MainPages.test.ts:44:3 TestTimeoutError: Test timed out in 5000ms.
SidePanel.heading.test.ts:84 AssertionError: expected [ DOMWrapper… ] to have a length of 1 but got 2
Tests  2 failed | 13800 passed | 40 skipped
```

`621f3e2b6` korrigiert die Überschriftenhierarchie. Beide Panel-Suiten bestanden mit 37 Tests. Die [Windows-CI](https://github.com/MichaelKayos/Minimap/actions/runs/49490372920/job/152355531844) bestand mit 13 825 Tests und scheiterte bei `npm run quality` an `studioDecision` (anschließend vereinfacht) und der bestehenden Duplizierung `dup:83adb8af` in GitDiffPane.vue:35–39 und GitRemoteBranchesPane.vue:36–41. Die Git-Ansichten bleiben unverändert. Ohne grünen Gesamtcheck bleiben die Kriterien offen und das Ticket in Umsetzung.

15.12.2026 · Nachprüfung auf `c680dfdef` bestanden. `npm run check` mit 13 802 bestandenen und 40 übersprungenen Tests, Build, Einstiegslimit und Qualität grün. `npm run quality:change -- --base 6c1711875` mit gemessener Abdeckung ohne blockierenden Befund. Die bekannte Duplizierung der Git-Ansichten ist ein Hinweis. Der frühere Timeout in MainPages.test.ts:44 war auch auf der Basis reproduzierbar und blieb im letzten Gesamtcheck aus.

Alle zehn Studio-Fälle 71–79 mit Ersatzanbieter bestanden. Die lokale Electron-Gesamtstufe hatte 256 bestandene Fälle, einen übersprungenen und zwei Fehler außerhalb des Studios. 32b und 40 fanden „Projektübergabe“ nach vorherigen Suchtests nicht. Beide Fehler traten auch auf unverändertem `main` bei `6c1711875` auf. Im gezielten Durchlauf bestanden alle 14 Fälle einschließlich Suche und Inbox. Beide Fälle 77 bestanden im zweiten vollständigen Durchlauf. Vor Freigabe entfernte Zitate bleiben aus Anfrage und Version heraus.

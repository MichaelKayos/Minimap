---
stage: verify
---

# 30: Personas im Projekt anlegen und bearbeiten

**What to build:** Im Research-Bereich eine Persona mit Ziel und Arbeitsbedingungen anlegen und auf einem zweiten Rechner aus demselben Projekt öffnen.

**Type:** task

**Blocked by:** 29

**Status:** ready-for-agent

Plan: [Research im Studio](../specs/research-im-studio.md) · [Entscheidungen](../spec.md) A1, A6, A8 · R1, R3, R6 · [Klickweg](../prototype/akteure/clickdummy.html#notizen)

Für die Projektdateien das Muster aus `src/main/studio/write.ts` nutzen. In dieser Runde gibt es keine automatisierte Simulation der Persona.

**Früher:** `design-studio/30`

## Abnahmekriterien

- [x] Die Ansicht „Personas“ ist neben dem Pool erreichbar. Im Leerzustand kann die erste Persona ohne Notiz oder Modellzugang angelegt werden.
- [x] Name, Rolle, Ziel und Arbeitsbedingungen sind Pflichtfelder. Abbrechen schreibt keine Datei. Zwei gleichnamige Profile bleiben über ihre Kennungen unterscheidbar.
- [x] Ein Projekt mit kopierter Persona-Datei und leerer lokaler App-Ablage zeigt das Profil. Die Datei enthält ausschließlich die in R3 genannten Felder.
- [x] Beim Umbenennen bleiben ID und Dateipfad gleich. Änderungen schreiben nur den geladenen Stand fort. Nach externer Änderung bleibt die fremde Fassung erhalten und die eigene Eingabe zur Prüfung sichtbar.
- [x] Defekte, unbekannte neuere oder nicht zum Dateinamen passende Profile erscheinen als Problem. Gültige Profile bleiben zugänglich. Ein Umgebungswechsel entfernt die alte Auswahl.
- [x] Tests mit isolierten Projektordnern prüfen Anlegen, erneutes Lesen, Namenskollision und Schreibkonflikt. Kein Modellaufruf und keine automatische Git-Aktion.

## Comments

15.12.2026 · Übergabe an den Autopilot nach Prüfung von Umfang, Abhängigkeiten und Abnahmekriterien. Referenz für den Entwurf ist der Clickdummy bei `a092c22d9`.

15.12.2026 · `826884159`, `9d60077a5`, `d392bddc8` · gebaut in Welle 1, Prüfung am Ende.

15.12.2026 · Die Live-Prüfung legte Mira im isolierten Projekt an. Die Projektdatei enthielt nur Schemafassung, ID, Name, Rolle, Ziel und Arbeitsbedingungen. Electron 73 bestand.

Gesamtprüfung nach der Integration von PR #65. `npm run quality:change -- --base 6c1711875` bestand mit geschätzten CRAP-Werten. `npm run check` scheiterte lokal im Testschritt.

```text
MainPages.test.ts:44:3 TestTimeoutError: Test timed out in 5000ms.
SidePanel.heading.test.ts:84 AssertionError: expected [ DOMWrapper… ] to have a length of 1 but got 2
Tests  2 failed | 13800 passed | 40 skipped
```

`621f3e2b6` korrigiert die Überschriftenhierarchie. Beide Panel-Suiten bestanden mit 37 Tests. Die [Windows-CI](https://github.com/MichaelKayos/Minimap/actions/runs/49490372920/job/152355531844) bestand mit 13 825 Tests und scheiterte bei `npm run quality` an `studioDecision` (anschließend vereinfacht) und der bestehenden Duplizierung `dup:83adb8af` in GitDiffPane.vue:35–39 und GitRemoteBranchesPane.vue:36–41. Die Git-Ansichten bleiben unverändert. Ohne grünen Gesamtcheck bleiben die Kriterien offen und das Ticket in Umsetzung.

15.12.2026 · Nachprüfung auf `c680dfdef` bestanden. `npm run check` mit 13 802 bestandenen und 40 übersprungenen Tests, Build, Einstiegslimit und Qualität grün. `npm run quality:change -- --base 6c1711875` mit gemessener Abdeckung ohne blockierenden Befund. Die bekannte Duplizierung der Git-Ansichten ist ein Hinweis. Der frühere Timeout in MainPages.test.ts:44 war auch auf der Basis reproduzierbar und blieb im letzten Gesamtcheck aus.

Alle zehn Studio-Fälle 71–79 mit Ersatzanbieter bestanden. Die lokale Electron-Gesamtstufe hatte 256 bestandene Fälle, einen übersprungenen und zwei Fehler außerhalb des Studios. 32b und 40 fanden „Projektübergabe“ nach vorherigen Suchtests nicht. Beide Fehler traten auch auf unverändertem `main` bei `6c1711875` auf. Im gezielten Durchlauf bestanden alle 14 Fälle einschließlich Suche und Inbox. Prüfweg 73. Zusätzlich beim Bearbeiten eine externe Änderung an der Projektdatei simulieren.

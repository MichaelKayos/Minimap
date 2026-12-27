---
stage: verify
---

# 04: Backlog erneut abrufen, ohne eigene Änderungen zu verlieren

**What to build:** Ein erneuter Abruf aktualisiert das Abbild, entfernt erledigte Work Items und fragt vor von Hand geänderten Dateien nach.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Plan: [Azure DevOps lesen](../specs/azure-devops-lesen.md) · Entscheidungen 3, 6

**Anforderungen:** A4, A10

## Abnahmekriterien

- [x] Ein Abruf ohne Änderungen in Azure DevOps ändert keine Datei im Repository.
  - Prüfung: standard · `git status` bleibt leer · manual
  - Beleg: test · backlog.test.ts und backlog-update.test.ts: ohne Änderungen schreibt ein zweiter Abruf nichts · 0539658d2
- [x] Entfernt werden nur Dateien von Work Items, die Azure DevOps als `Completed` oder `Removed` meldet, und erst nach vollständigem Lesen; nicht mehr sichtbare bleiben und werden genannt.
  - Prüfung: critical · Kein Entfernen nach einem Fehler, bei 0 Treffern ohne ausdrückliche Meldung je Work Item oder bei fehlendem Leserecht · manual
  - Beleg: test · backlog-update.test.ts: „Erledigte Work Items“ und „Nichts verschwindet und nichts ändert sich“ · 0539658d2
- [x] Vor dem Überschreiben oder Entfernen von Hand geänderter Dateien nennt Minimap sie und fragt; „Behalten“ lässt alle genannten stehen.
  - Prüfung: critical · Inhalt bleibt nach „Behalten“ gleich · manual
  - Beleg: test · backlog-update.test.ts: fragt vor jeder Änderung, „Behalten“ lässt alle genannten stehen · 0539658d2
- [x] Andere Zeilenenden allein gelten nicht als Änderung.
  - Prüfung: standard · Test mit CRLF · manual
  - Beleg: test · backlog-update.test.ts und backlog-file.test.ts mit CRLF · 0539658d2
- [x] Dateien ohne passende Herkunft fasst der Abruf nie an.
  - Prüfung: critical · Fremde Datei bleibt gleich · manual
  - Beleg: test · backlog-update.test.ts: Dateien ohne passende Herkunft bleiben, ohne Frage · 0539658d2
- [x] Nach einem Abbruch mitten im Schreiben stellt der nächste Abruf den vollständigen Stand her.
  - Prüfung: critical · Test mit Abbruch nach der ersten Datei · manual
  - Beleg: test · backlog-update.test.ts: nach einem Abbruch mitten im Schreiben stellt der nächste Abruf den Stand her · 0539658d2
- [x] Der Index für Markdown-Verweise lässt den Ordner aus.
  - Prüfung: standard · Verweise in Tickets bleiben vollständig · manual
  - Beleg: test · tests/unit/main/explorer/markdown-index.test.ts · 0539658d2
- [x] Die Rückfrage zu geänderten Dateien entspricht dem Clickdummy.
  - Prüfung: review · Abgleich mit `#ueberschreiben` · manual
  - Beleg: screenshot · ![Rückfrage, 1280 px](assets/04-ueberschreiben-1280.png) ![Rückfrage, 1030 px](assets/04-ueberschreiben-1030.png) · 77dd01e5e
- [x] Nach „Behalten“ fragt ein Abruf zu derselben Datei erst wieder, wenn sich das Work Item in Azure DevOps geändert hat oder dort erledigt wurde (Entscheidung 23).
  - Prüfung: critical · Datei bleibt ohne Frage unverändert; neue Revision fragt wieder · manual
  - Beleg: test · kept-answers.test.ts · 0539658d2

## Comments

2026-12-23 · Gebaut in `8e2a2a921` bis `65a73d0b9`, Prüfung am Ende des Laufs. Lokal: Typen, `quality:change`, Probe „Entfernen“ und die erweiterte Journey (Job 07, mit az-Ersatz) grün. `check:fast` rot durch einen fremden Hook-Timeout (`plugin-area.test.ts`), allein grün. 18 Schutzstellen einzeln ausgebaut, um die Tests zu prüfen. Am echten Dienst ungeprüft: die Antwort mit `errorPolicy: omit`.

2026-12-23 · Entscheidung 23 gebaut in `db6cdd219`.

2026-12-24 · Alle Kriterien belegt, `CI grün` auf `0539658d2`, zur Prüfung. Ungeprüft: der echte Dienst (Ticket 08). Bekannt: Ändert sich in `connection.json` nur die Schreibweise, schreibt der nächste Abruf alle Dateien einmal neu; ein Wechsel zwischen Name und Kennung des Projekts gilt als andere Verbindung.

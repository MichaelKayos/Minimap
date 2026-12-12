---
resolved_from: ready-for-agent
stage: verify
---

# 04: Chats, Nachrichten und Profile aus Dateien lesen

**What to build:** Der Hauptprozess liest `.minimap/chats/` und `.minimap/agents/` mit Valibot-Schemas, beobachtet sie mit einem Watcher je Umgebung und liefert ein Read-Model; was bei der Baseline schon da ist, ist Historie.

**Type:** task

**Status:** resolved

Plan: [spec.md](../spec.md), §4, Q3, Q4, Q10, Q21, MI-01, MI-02, MI-11.

## Abnahmekriterien

- [x] Schemas für `thread.md`, Nachricht und Agentenprofil wie in §4 (mit `references[].kind` `epic`, `feature`, `ticket` aus Q32); ungültige Teile fallen auf Standardwerte, ungültige Dateien werden mit Grund diagnostiziert, nie geworfen.
- [x] Ein Watcher je Umgebung; Fenster teilen das Read-Model. Eine extern geschriebene gültige Nachricht erscheint ohne Neustart (MI-01).
- [x] Pfade nur unterhalb der Umgebung: kein `..`, keine absoluten Pfade, kein Symlink nach außen (MI-11).
- [x] Baseline: beim ersten Öffnen, nach Branchwechsel und nach Verlust des Journals ist alles Vorhandene Historie und startet nichts (Q10). Das Read-Model kennzeichnet, was danach neu ist.
- [x] Ergebnisse statt Ausnahmen (`Refused<…>` mit geschlossener Menge von Gründen).
- [x] Unit-Tests für Schemas und Pfadprüfung; Integrationstest mit echtem temporärem Ordner (atomares Umbenennen, Schreiben in Stücken, doppeltes Ereignis, gelöschter Chat).

## Comments

- Der Hauptprozess liest YAML-Frontmatter mit gesperrten Aliasen und prüft das Dateimodell mit Valibot. Der erste Abruf über `inbox:list` hängt das Fenster an das gemeinsame Leseobjekt.
- Sieben Tests für Parser und tatsächlichen Dateiwächter sowie zwei Tests zur IPC-Abdeckung bestanden. Der Zusteller aus 08 übernimmt den Aufruf für Journalverlust und die dauerhafte Deduplizierung. Der Leser prüft HEAD und Git-Sperrdateien vor und nach dem Scan. Nichtatomare externe Schreibfolgen können nach einer Ruhephase vollständig aussehen. Der dauerhafte Schreibweg veröffentlicht atomar.

- Die integrierte Schnellprüfung meldete falsche Kanalnamen in `channels.test.ts` (`inbox:list`, `inbox:changed`); beide auf das Punktformat umgestellt. Außerdem traten drei bereits auf dem Ausgangsstand reproduzierte `FontFace is not defined`-Fehler auf.

- Die Dateisystemtests und die Fake-E2E-Fälle bestätigen den geteilten Wächter, externe Publikation, Pfadgrenzen, Baseline und Branchwechsel.

- Nachprüfung auf `cd76dd7d`: Alle 66 gezielten Inbox-Unit- und Komponententests bestanden. Fake-E2E bestätigte externe Dateiveröffentlichung (`run-EYlr9E`), Branchwechsel als Historie (`run-U72pC4`) sowie Pfadgrenzen und getrennte Umgebungen (`run-UkflsX`). Gemeinsamer Wächter, gestückelte und atomar veröffentlichte Dateien, Dedupe und Baseline bei Journalverlust sind in den Dateisystemtests geprüft. Abnahme bestanden.

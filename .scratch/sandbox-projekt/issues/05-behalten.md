---
stage: verify
---

# 05: Sandbox-Projekt behalten

**What to build:** „Behalten …“ verschiebt eine Sandbox an einen gewählten Ort und macht sie zu einem gewöhnlichen Ordner; ein Baustein im Hauptprozess, den 06 und 09 aufrufen.

Plan: [Entscheidungen](../specs/sandbox-projekt.md) 10, 13, 20, 24; [ADR 0048](../../../docs/adr/0048-sandbox-projekte-im-eigenen-ordner.md).

**Type:** task

**Blocked by:** 02, 04

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Der Aufruf nimmt einen Zielpfad aus dem Ordnerdialog des Systems; Abbrechen dort ändert nichts
  - Prüfung: standard · Test mit Fake-Dialog · manual
  - Beleg: test · keep.test.ts „Ort wählen“; CI grün · 0ac53a834
- [x] Die Sandbox zieht samt Worktrees an den Ort: Umbenennen auf demselben Laufwerk, bei `EXDEV` Kopieren, Prüfen, dann Löschen der Quelle über den Baustein aus 04; `git worktree repair` verbindet die Worktrees neu; die Markierung wird entfernt
  - Prüfung: critical · Test mit Datei-Fake, der beim Umbenennen `EXDEV` liefert; danach stimmt `git worktree list` · manual
  - Beleg: test · keep.test.ts (Umzug, anderes Laufwerk mit Fake), keep.real-git.test.ts; CI grün · 0ac53a834
- [x] Der neue Ordner steht ohne Sandbox-Kennzeichen in „Zuletzt geöffnet“; Minimaps Daten zum alten Pfad werden gelöscht wie in 04, nicht mitgenommen
  - Prüfung: standard · Unit-Test der Liste und der Ports · manual
  - Beleg: test · folder-carry.test.ts, sandbox-deletion-parts.test.ts „nimmt nach dem Behalten den neuen Ordner ohne Kennzeichen in die Liste“; Abweichung vom Nutzer angenommen, siehe Comments; CI grün · 0ac53a834
- [x] Ergebnis statt Ausnahme: existiert das Ziel schon, läuft eine Session in der Sandbox oder scheitert das Kopieren, verschiebt Minimap nicht (Quelle unverändert) und nennt den Grund aus einer geschlossenen Menge
  - Prüfung: review · Test je Grund; nach Abbruch beim Kopieren bleibt die Quelle vollständig · manual
  - Beleg: test · keep.test.ts „Gründe, aus denen sie bleibt“, „beim Kopieren auf ein anderes Laufwerk“; CI grün · 0ac53a834

## Comments

- Prüfung von Hand vor dem Schließen: eine Sandbox mit Worktree auf ein zweites echtes Laufwerk behalten.
- 2026-12-20: Übergabe an den Autopilot.
- 2026-12-22: Gebaut in Welle 3 (e927c521a bis 06342366d), Prüfung am Ende. Offen bis dahin: Behalten auf ein zweites echtes Laufwerk von Hand; macOS mit exFAT ungeprüft.
- 2026-12-23: Fertig zum Nachprüfen auf 0ac53a834. CI grün (Lauf 51224095501): Format, Typen, Lint, Unit-Tests mit Abdeckung, fallow, Build, E2E unter Linux, Proben „Entfernen“. Lokal: `quality:change` ohne Befund; betroffene E2E auf 37ae04f33 227 von 228, der eine Fall (sandbox-aufraeumen, Fehler im Protokoll) in 0ac53a834 behoben und danach dreimal grün. Abweichung von Kriterium 3, vom Nutzer am 2026-12-23 angenommen: „Behalten …“ nimmt ungespeicherten Text (Editor, Entwürfe) an den neuen Ort mit, alles andere wird gelöscht. Das Kriterium sagt „nicht mitgenommen“; sonst ginge Text verloren, den nur Minimap hält. Entscheidung 13 im Plan ist so geändert. Beleg: folder-carry.test.ts, sandbox-deletion-parts.test.ts. Nicht mit einem zweiten echten Laufwerk und nicht mit dem echten Ordnerdialog geprüft. Grenzen: geplante Aufträge bleiben unter dem alten Pfad und laufen nicht mehr; Antwortentwürfe der Inbox bleiben erhalten, sind aber nicht zu sehen; ein Absturz mitten im Umzug kann Text am alten Pfad lassen.

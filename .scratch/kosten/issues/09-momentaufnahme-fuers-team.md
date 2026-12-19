---
stage: build
---

# 09: Momentaufnahme für das Team

**What to build:** Auf Wunsch schreibt Minimap die Summen dieses Rechners als Momentaufnahme ins Repo. Andere sehen dann die Kosten des ganzen Teams je Ticket und Feature.

**Type:** task

**Blocked by:** 05, 07

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Die Momentaufnahme liegt unter `.minimap/usage/<Rechnername>.json`, eine Datei je Rechner (entschieden 2026-12-19). Der Rechnername ist der Hostname, in einen sicheren Dateinamen übersetzt.
- [ ] Sie enthält nur Summen (je Ticket, Session, Modell und Tag), keine Prompts, Inhalte oder Pfade; die Kennzahlen aus 12 nur als Zahlen. Gekennzeichnet ist sie nur mit dem Rechnernamen, ohne Benutzername oder E-Mail.
- [ ] Je Session steht die Zuordnung dabei (Tickets, Feature, Epic), auch die lokale Verknüpfung mit einem Epic aus Ticket 13, damit andere sie ohne die Datei dieses Rechners sehen.
- [ ] Geschrieben wird nur auf ausdrücklichen Klick („Für das Team speichern“), nie im Hintergrund.
- [ ] Die Ansicht „Kosten“ führt die Momentaufnahmen anderer mit den eigenen Summen zusammen, ohne Sessions doppelt zu zählen (Schlüssel: Session-ID). Wahlweise zeigt sie „nur ich“ oder „Team“.
- [ ] Das Format ist in `docs/agents/issue-tracker.md` beschrieben.

## Comments

- 2026-12-19: Gebaut in Welle 6 (implement-feature), Commits `84ee830cf` … `80d4efcc5` auf `worktree-kosten-felder`. Der Rechnername kommt aus `HostPlatform.machineName()`. Eine Session dieses Rechners zählt immer aus den eigenen Daten, unter fremden gewinnt das neueste `writtenAt`. Tickets werden über Feature und Dateiname verwiesen, weil Nummer und Bereich nicht eindeutig sind. Beginn und Ende stehen als Zeitpunkte drin (Mindestumfang der Spec). Der Schalter „Nur ich“ / „Team“ erscheint nur, wenn fremde Momentaufnahmen da sind, und gilt für alle Kostenseiten. E2E-Schritt geschrieben, läuft in der Prüfung am Ende.

- 2026-12-19: Triage für den Bau (implement-feature, PR #118): Entschieden vom Nutzer: eine Datei je Rechner unter `.minimap/usage/`, benannt nach dem Hostname, geschrieben nur auf Klick. Gebaut in Welle 5.

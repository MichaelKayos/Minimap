---
stage: verify
---

# 09: Momentaufnahme für das Team

**What to build:** Auf Wunsch schreibt Minimap die Summen dieses Rechners als Momentaufnahme ins Repo. Andere sehen dann die Kosten des ganzen Teams je Ticket und Feature.

**Type:** task

**Blocked by:** 05, 07

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Momentaufnahme liegt unter `.minimap/usage/<Rechnername>.json`, eine Datei je Rechner (entschieden 2026-12-19). Der Rechnername ist der Hostname, in einen sicheren Dateinamen übersetzt.
- [x] Sie enthält nur Summen (je Ticket, Session, Modell und Tag), keine Prompts, Inhalte oder Pfade; die Kennzahlen aus 12 nur als Zahlen. Gekennzeichnet ist sie nur mit dem Rechnernamen, ohne Benutzername oder E-Mail.
- [x] Je Session steht die Zuordnung dabei (Tickets, Feature, Epic), auch die lokale Verknüpfung mit einem Epic aus Ticket 13, damit andere sie ohne die Datei dieses Rechners sehen.
- [x] Geschrieben wird nur auf ausdrücklichen Klick („Für das Team speichern“), nie im Hintergrund.
- [x] Die Ansicht „Kosten“ führt die Momentaufnahmen anderer mit den eigenen Summen zusammen, ohne Sessions doppelt zu zählen (Schlüssel: Session-ID). Wahlweise zeigt sie „nur ich“ oder „Team“.
- [x] Das Format ist in `docs/agents/issue-tracker.md` beschrieben.

## Comments

- 2026-12-19: Gebaut in Welle 6 (implement-feature), Commits `84ee830cf` … `80d4efcc5` auf `worktree-kosten-felder`. Der Rechnername kommt aus `HostPlatform.machineName()`. Eine Session dieses Rechners zählt immer aus den eigenen Daten, unter fremden gewinnt das neueste `writtenAt`. Tickets werden über Feature und Dateiname verwiesen, weil Nummer und Bereich nicht eindeutig sind. Beginn und Ende stehen als Zeitpunkte drin (Mindestumfang der Spec). Der Schalter „Nur ich“ / „Team“ erscheint nur, wenn fremde Momentaufnahmen da sind, und gilt für alle Kostenseiten. E2E-Schritt geschrieben, läuft in der Prüfung am Ende.

- 2026-12-19: Triage für den Bau (implement-feature, PR #118): Entschieden vom Nutzer: eine Datei je Rechner unter `.minimap/usage/`, benannt nach dem Hostname, geschrieben nur auf Klick. Gebaut in Welle 5.

- 2026-12-19: Fertig gebaut (implement-feature). CI grün: Lauf [50486303561](https://github.com/MichaelKayos/Minimap/actions/runs/50486303561) auf `0017f429c`. Nach dem Review (Nutzerentscheidung 2026-12-19): Statt des rohen Hostnamens gibt es eine umbenennbare Rechner-Bezeichnung mit zufälliger `machineId` (lokal in `machine-label.json`), damit der Name des Besitzers nicht ungefragt im Repo steht (`fc499509b`); das erste Kriterium ist so gemeint (Dateiname aus der Bezeichnung, Vorgabe Hostname bis zum ersten Punkt). Sessions ohne Verbrauch stehen nicht in der Momentaufnahme (`010df0c2e`). Das Format steht in `docs/agents/issue-tracker.md`. Von Hand prüfen: Momentaufnahme zweier Rechner im selben Repo (ohne Doppelzählung, mit Umbenennen).
- 2026-12-19, Review: abnehmen — Alle sechs Kriterien sind im Code und in den Unit-, Komponenten- und E2E-Tests belegt (nur Zahlen und IDs, Schreiben nur auf Klick, eigene Session gewinnt über die Session-ID, ungültige Dateien fallen weg) und die CI ist grün; offen bleiben als Folgetickets die übers Roaming-Profil oder eine Rechnerkopie geteilte `machineId` und ungeprüfte unendliche oder negative Zahlen in fremden Momentaufnahmen.
- 2026-12-19: Nach dem Review (`8b3f9dbca`, `ba28cff72`): Sessions mit unendlichen oder negativen Zahlen in fremden Momentaufnahmen fallen weg. CI grün: Lauf [50495083253](https://github.com/MichaelKayos/Minimap/actions/runs/50495083253) auf `89ec08605`. Offen als Folgeticket: eine über Roaming-Profil oder Rechnerkopie geteilte `machineId`.

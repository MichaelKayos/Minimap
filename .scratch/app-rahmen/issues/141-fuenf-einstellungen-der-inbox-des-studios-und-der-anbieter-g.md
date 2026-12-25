# 141: Fünf Einstellungen der Inbox, des Studios und der Anbieter: Geltung und Schreibregel

**What to build:** Archivfrist und Hinweise der Inbox, die Laufgrenzen der Inbox, die gewählte Regel des Studios und Konto und Anbieterziel eines Ordners werden Definitionen der Schicht, mit der Geltung und dem Merkmal aus E180.

**Type:** task

**Blocked by:** 120, 119

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 119, 131, 132, 135, 180, 179

**Anforderungen:** A14, A23, A28

Zeilen der Einordnung (5 von 67): `inbox-view.json · archiveDays, notices`, `agent-inbox/<SHA-256>.jsonl · Grenzen`, `studio-rules.json`, `provider-settings.json · account:<Ordner>`, `provider-settings.json · folder:<Ordner>`. Tabelle: [Einordnung der Profildateien](../../architecture/research/einordnung/d-profildateien.md). Entschieden mit E180. Dass `studio-rules.json` nur auf Klick ins Projekt wandert, folgt E135 und E179 und ist nicht eigens entschieden.

## Abnahmekriterien

- [ ] Jede der fünf Zeilen hat eine Definition (E180): `archiveDays` und `notices` der Inbox mit Geltung `app`; die Laufgrenzen der Inbox mit Geltung `folder`, „lokal“ und dem Merkmal „trägt Rechte“, heraus aus dem Journal; `studio-rules.json` mit Geltung `folder` im Projekt; Konto und Anbieterziel eines Ordners mit Geltung `folder`, „lokal“ und dem Merkmal „trägt Rechte“. Für das Merkmal gilt der strengste Wert.
  - Prüfung: critical · Test gegen die Entscheidung im Plan; Regeltest aus 119 · manual
- [ ] Die drei Werte mit dem Merkmal ändert nur der Besitzer (E119, E132); die übrigen schreibt, wer `control` hat. `studio-rules.json` schreibt Minimap nur auf Klick des Nutzers ins Projekt.
  - Prüfung: critical · Test je Zeile und je Art von Aufrufer · manual
- [ ] Der Umzug ist ein Schritt des Mechanismus aus 120, mit Sicherung der alten Datei; kein Wert geht verloren, und ein zweiter Lauf ändert nichts (A28).
  - Prüfung: critical · Test mit einem Profil alter Form unter `fixtures/`: Werte vor und nach dem Umzug gleich, zweiter Lauf ohne Änderung · manual

## Comments

# 140: Vertrauen und Freigaben je Ordner als Definitionen, die Rechte tragen

**What to build:** Vertrauen in Erweiterungen, der Entwicklungsordner, die Freigabe der Worktree-Einrichtung, der Schalter der Interaktionen je Umgebung und Rollen und Vertrauen der Inbox werden Definitionen, die Rechte tragen, und ziehen aus ihren eigenen Dateien in die Ablage der Schicht.

**Type:** task

**Blocked by:** 120, 119, erweiterungen/94

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 88, 107, 132, 133, 135, 213, 214, 233

**Anforderungen:** A14, A23, A28

Zeilen der Einordnung (6 von 67): `extension-trust.json`, `extension-development.json`, `worktree-setup.json`, `interaction-settings.json`, `inbox-roles-<id>.json`, `inbox-access-<id>.json · trust`. Tabelle: [Einordnung der Profildateien](../../architecture/research/einordnung/d-profildateien.md).

Die Definition des Entwicklungsordners zieht erweiterungen/82 in Schritt 10 in die Daten von `extension-development`: Die Einstellung kommt von der Erweiterung, gesetzt wird sie nur von der Ordnerwahl, und über `settings.set` ist sie nicht schreibbar (E213). Dieses Ticket zieht den Wert um und legt die Definition bis dahin im Kern an.

Entschieden mit E233 (ergänzt E214): Die Rolle der Inbox setzt nur der Handler von `inbox.reviewRoles`, mit dem Wert, den der Kern rechnet; `settings.set` schreibt sie nicht. Heute nimmt die Route nur Kennung und Token, den Stand mit Fingerabdruck rechnet der Hauptprozess (`src/main/agent-inbox/role-authority.ts:73-78`). Wie der Handler in die Schicht schreibt, legt dieses Ticket fest; die Operation selbst baut agent-inbox/65.

## Abnahmekriterien

- [ ] Fünf Definitionen haben Geltung `folder` mit „lokal“ (`extension-trust.json`, `worktree-setup.json`, `interaction-settings.json`, `inbox-roles-<id>.json`, `trust` aus `inbox-access-<id>.json`), der Entwicklungsordner hat Geltung `app`; alle tragen Rechte.
  - Prüfung: critical · Regeltest aus 119; Test: Eine Datei im Projekt bleibt ohne Wirkung · manual
- [ ] Unlesbar gilt: nicht vertraut, keine Freigabe der Einrichtung, Interaktionen aus (auch wenn `interactionsDefault` an ist), Rolle nicht bestätigt, Vertrauen `approval`, kein Entwicklungsordner (E133).
  - Prüfung: critical · Test je Wert mit beschädigter Datei · manual
- [ ] Was im Projekt Rechte nur nennt (`.minimap/worktree.json`, `.minimap/extensions/`, `.minimap/agents/<id>.md`), wirkt erst durch den Eintrag im Profil.
  - Prüfung: critical · Test: Projektdatei ohne Eintrag im Profil bleibt ohne Wirkung · manual
- [ ] Die Einträge `entries` in `inbox-access-<id>.json` bleiben als Register liegen (143).
  - Prüfung: standard · Test: Einträge vor und nach dem Umzug gleich · manual
- [ ] Der Umzug ist ein Schritt des Mechanismus aus 120, mit Sicherung der alten Datei; kein Wert geht verloren, und ein zweiter Lauf ändert nichts (A28).
  - Prüfung: critical · Test mit einem Profil alter Form unter `fixtures/`: Werte vor und nach dem Umzug gleich, zweiter Lauf ohne Änderung · manual
- [ ] Der Entwicklungsordner ist über `settings.set` für keinen Aufrufer schreibbar, auch nicht für `owner`: Bis erweiterungen/82 setzt ihn nur die bestehende Ordnerwahl mit Dialog (E213).
  - Prüfung: critical · Test: `settings.set` auf den Schlüssel wird für `owner` abgewiesen; Test: Ordner wählen, der Wert steht in der Schicht · manual
- [ ] Die Rolle der Inbox ist über `settings.set` für keinen Aufrufer schreibbar, auch nicht für `owner`: Sie setzt nur der Handler von `inbox.reviewRoles`, mit dem Stand, den der Kern für Kennung und Token der Entscheidung rechnet (E233). Vertrauen der Inbox und der Schalter der Interaktionen bleiben Einstellungen, die Rechte tragen und die der Besitzer über `settings.set` schreibt (E214).
  - Prüfung: critical · Test: `settings.set` auf die Rolle wird für `owner` abgewiesen; Test: Eine Rolle bestätigen schreibt den Stand, den der Kern rechnet, in die Schicht; Test: `settings.set` auf Vertrauen und Schalter gelingt dem Besitzer und wird für `plugin` abgewiesen · manual

## Comments

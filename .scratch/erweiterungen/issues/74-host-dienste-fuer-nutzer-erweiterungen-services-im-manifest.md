# 74: Host-Dienste für Nutzer-Erweiterungen: `services` im Manifest, gedeckt vom Vertrauen

**What to build:** Ein Nutzer-Plugin nennt im Manifest die Dienste (`services`) und die Operationen (`calls`), die es über die Fläche der API v1 hinaus braucht; die Vertrauensfrage zeigt beide, und das Vertrauen des Nutzers deckt sie (E138, E162, E183). Ohne beide Felder behält es genau die Fläche der API v1.

**Type:** task

**Blocked by:** 57, 65, 66, 67, 68, 52, agenten-zugriff/48, 95, 97

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 128, 137, 138, 162, 163, 164, 183, 190, 212, 213, 189, 191, 227, 237, 269

**Anforderungen:** A10

Kein Eintrag der Erlaubnisliste. Entschieden ist: Ein Manifest ohne beide Felder behält genau die Fläche der API v1 (E162); über `services` kommen genau `settings.watch` und `platform.id` zu Nutzer-Plugins (E189); `publish` ist kein Dienst und hängt am Feld `events` (E190); die Sperre gilt am Dienst für jede Kern-Erweiterung und an den Dateioperationen für jeden Aufrufer der Art `plugin` (E191, E212). Die Wörter je Dienst und Operation legt dieses Ticket an (Befund 18 der ersten Prüfung). `loadData`, `saveData`, `log` und `publish` baut 75 (E128). Entschieden mit E227 (war Vorschlag V10): Vertrauen für eine Erweiterung aus den Nutzerdaten gilt profilweit je Kennung und Hash des Inhalts, und ohne Fenster lädt eine unvertraute nicht. Stand am Code, [Einordnung](../../architecture/research/einordnung/e-host-dienste.md): Heute gilt Vertrauen je Umgebung (`src/main/ipc/plugins/extension-trust.ts:38-47`) und wird nur für Erweiterungen aus dem Ordner einer Umgebung gefragt (`src/main/ipc/plugins/user-extensions.ts:185`).

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

Aus der dritten Prüfung (Befund 8): Die zwei Sätze zum Pfad in einem Worktree und zum Weiterruf einer Kern-Erweiterung in Kriterium 4 sind je die strengere von zwei Regeln; der Nutzer hat sie mit E237 entschieden.

## Abnahmekriterien

- [ ] Ein Manifest ohne `services` und ohne `calls` bekommt genau die Fläche der API v1 (Tabelle „Die API v1 im Dienstmodell“ der Einordnung); eine bestehende Erweiterung läuft unverändert und fragt nicht neu (E162).
  - Prüfung: critical · Bestehende Tests der API laufen; Test mit einem Manifest ohne beide Felder · manual
- [ ] Für Nutzer-Plugins bleibt die Breite der API v1: Dateien nur als Text, nur in der aktiven Umgebung, `update` nur mit `expect`; eigene Daten ein Dokument bis 1 MB; Protokoll nur Text. Jede Methode der API v1 hat genau einen Weg (E212): `files.*`, `settings.get` und `settings.set` rufen als `plugin` die Operationen des Katalogs (erweiterungen/62), `data.*` und `logger.*` laufen über den Host (75). Bytes, Anlegen, Löschen, Verzeichnisse, Worktrees, gewählte Ordner, alle offenen Umgebungen und Meldedialoge fehlen im Typ (E163). Über die API v1 hinaus bekommen Nutzer-Plugins genau zwei Dinge: Änderungen der eigenen Einstellungen beobachten (`settings.watch`) und das Betriebssystem lesen (`platform.id`) (E189).
  - Prüfung: critical · Typtest; Test je Gurt aus `src/shared/extension-api/guards.ts`; Test: Keine Methode der API v1 hat zwei Wege · manual
- [ ] Unter `services` lädt ein Manifest genau zwei Namen, `settings` und `platform` (E189). Jeder andere Name (`files`, `profile`, `log`, `appFiles`, `pty`, `guests`, `attention`, `windows`, `system`) lässt es nicht laden, mit einem geschlossenen Grund (E137, E163).
  - Prüfung: critical · Test je Name mit einem Manifest unter `fixtures/` · manual
- [ ] Die Sperre gilt für jeden Aufrufer der Art `plugin` an jeder Dateioperation des Katalogs, mit derselben Funktion wie am Dienst `files` (57; E191, E212). Der Pfad zählt an der Operation immer relativ zur Umgebung, auch wenn er in einem Worktree liegt: Ein Schreiben unter `.claude/worktrees/` ist dort gesperrt. Die Sperre gilt auch für den Weiterruf einer Kern-Erweiterung auf eine schreibende Dateioperation, gleich welchen Aufrufer er trägt (E237). Nennt ein Manifest unter `calls` eine Dateioperation über die Breite der API v1 hinaus, lädt es nicht; maßgeblich ist eine feste Liste der Dateioperationen des Katalogs ohne die zwei, auf die `files.read` und `files.update` fallen.
  - Prüfung: critical · Test je gesperrtem Pfad und je Zeile der Tabelle „Die Sperre für die neuen Methoden“ der Einordnung mit einem Aufrufer der Art `plugin`; Test: Ein Manifest mit einer Dateioperation außerhalb der Breite lädt nicht; Regeltest: Eine neue Dateioperation des Katalogs ohne Eintrag in der Liste scheitert; Test: Schreiben in einen Worktree unter `.claude/worktrees/` über eine Dateioperation wird abgewiesen; Test: Der Weiterruf einer Kern-Erweiterung mit dem Aufrufer `owner` auf einen gesperrten Pfad wird abgewiesen · manual
- [ ] Die Vertrauensfrage und die Liste der Erweiterungen nennen je Dienst ein Wort und je Operation das Wort ihres Bereichs, das Wort ihrer Wirkung und ihre Kennung. Alle Wörter kommen deutsch und englisch aus `src/shared/i18n/`; eine Frage je Dienst und einen erklärenden Satz gibt es nicht. Ein Regeltest scheitert, wenn ein Präfix des Katalogs kein Wort hat (Vorschlag V11 der Einordnung).
  - Prüfung: review · Komponententest; Regeltest der Wörter; Live-Prüfung in der laufenden App in beiden Sprachen, kein Hinweissatz · manual
- [ ] Ändern sich `services` oder `calls` eines Manifests, ändert sich der Inhalts-Hash, und die Vertrauensfrage kommt erneut; bis dahin läuft die Erweiterung nicht.
  - Prüfung: critical · Test: Manifest ändern, Erweiterung startet erst nach neuem Vertrauen · manual
- [ ] Eine Erweiterung aus den Nutzerdaten startet erst nach der Vertrauensfrage, mit und ohne `services` und `calls` (E269, gebaut in 97); der Entwicklungsordner bleibt ausgenommen, solange `extension-development` an ist (E164, E213). Dieses Vertrauen gilt profilweit je Kennung und Hash des Inhalts; ohne Fenster lädt eine unvertraute Erweiterung nicht (E227).
  - Prüfung: critical · Test je Herkunft: Umgebung, Nutzerdaten, Entwicklungsordner mit ein- und ausgeschalteter Erweiterung; Test: Vertrauen aus einem Fenster gilt in einer zweiten Umgebung; Test ohne Fenster: Eine unvertraute lädt nicht, eine vertraute lädt · manual
- [ ] Die generierten Typen von `packages/extension-api`, `docs/erweiterungs-api.md` und `docs/breaking-changes.md` sind nachgezogen.
  - Prüfung: standard · Regeltest der generierten Typen; Dokumente im Diff · manual

## Comments

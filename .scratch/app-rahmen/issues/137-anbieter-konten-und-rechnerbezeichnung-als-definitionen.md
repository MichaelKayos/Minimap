# 137: Anbieter, Konten und Rechnerbezeichnung als Definitionen

**What to build:** Die Vorgaben der Anbieter, das Standardkonto, die Richtlinie des Ordners, die Konten eines Projekts und die Bezeichnung des Rechners werden Definitionen der Schicht und ziehen aus `provider-settings.json`, `provider-policy.json` und `machine-label.json` in ihre Ablage.

**Type:** task

**Blocked by:** 120, 119

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 119, 131, 132, 133, 135

**Anforderungen:** A14, A23, A28

Zeilen der Einordnung (5 von 67): `provider-policy.json`, `provider-settings.json · defaults`, `provider-settings.json · account`, `provider-settings.json · accounts:<Ordner>`, `machine-label.json`. Tabelle: [Einordnung der Profildateien](../../architecture/research/einordnung/d-profildateien.md). `account:<Ordner>` und `folder:<Ordner>` aus derselben Datei führt 141. Konten, Preise und Prompts selbst sind Bestand und bleiben außerhalb der Schicht (E131).

## Abnahmekriterien

- [ ] `defaults`, `account` und die Bezeichnung des Rechners haben Definitionen mit Geltung `app`.
  - Prüfung: standard · Test gegen Tabelle B der Einordnung · manual
- [ ] Die Richtlinie des Ordners und die Konten eines Projekts (`accounts:<Ordner>`) haben Geltung `folder` mit „lokal“ und tragen Rechte.
  - Prüfung: critical · Regeltest aus 119; Test: Eine Datei im Projekt bleibt ohne Wirkung · manual
- [ ] Ist die Richtlinie unlesbar, gilt `{ trusted: false }`, und kein Anbieter startet ohne Klick. Sind die Konten unlesbar, gilt kein Konto. Ohne Eintrag bleibt es bei den Vorgaben von heute (E133).
  - Prüfung: critical · Test je Schlüssel: beschädigter Wert und fehlender Eintrag · manual
- [ ] Diese Werte ändert nur der Mensch (E119).
  - Prüfung: critical · Test je Art von Aufrufer · manual
- [ ] Der Umzug ist ein Schritt des Mechanismus aus 120, mit Sicherung der alten Datei; kein Wert geht verloren, und ein zweiter Lauf ändert nichts (A28).
  - Prüfung: critical · Test mit einem Profil alter Form unter `fixtures/`: Werte vor und nach dem Umzug gleich, zweiter Lauf ohne Änderung · manual

## Comments

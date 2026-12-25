# 33: Ein Kern je Profil: `serve` und App teilen einen Prozess

**What to build:** Je Profil läuft genau ein Kern: `minimap serve` und die App nehmen dieselbe Einzelinstanz-Sperre, ein Start der App neben einem Kern ohne Fenster öffnet das Fenster im selben Prozess, und `minimap stop` beendet einen mit `serve` gestarteten Kern.

**Type:** task

**Blocked by:** 32

**Status:** needs-triage

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Entscheidungen 14, 17, 18, 23

**Anforderungen:** A1

Geteilte Dateien mit 32 und 34: `src/main/app/compose.ts`, `src/main/adapters/electron/app-shell.ts`, `src/main/app/minimap-cli.ts`.

## Abnahmekriterien

- [ ] Läuft die App mit Fenster, startet `minimap serve` keinen zweiten Prozess: Der Befehl meldet als Wort, dass der Kern schon läuft, und endet mit Exitcode 0. Die Befehle der CLI erreichen die laufende App.
  - Prüfung: standard · E2E: ein Prozess je Profil gezählt, Datei der Tür unverändert · manual
- [ ] Läuft ein Kern aus `minimap serve` und der Nutzer startet die App, öffnet derselbe Prozess ein Fenster; es entsteht kein zweiter Kern, und die Tür antwortet durchgehend.
  - Prüfung: standard · E2E: zweiter Start, Prozesskennung des Kerns gleich, Fenster sichtbar · manual
- [ ] Schließt der Nutzer dieses Fenster wieder, läuft der mit `serve` gestartete Kern weiter und die Tür antwortet. Eine normal gestartete App verhält sich beim Schließen des letzten Fensters je System wie heute.
  - Prüfung: standard · E2E beider Wege; die bestehenden Tests zum Beenden laufen durch · manual
- [ ] `minimap stop` beendet einen mit `serve` gestarteten Kern ohne Fenster und ohne laufende Session geordnet (Datei der Tür weg, `serve` endet mit Exitcode 0); ohne laufenden Kern antwortet er `app-not-running`. `minimap --help` nennt `stop`.
  - Prüfung: standard · E2E: `stop` aus einem zweiten Terminal, danach `app-not-running` · manual
- [ ] Läuft eine Session oder ist ein Fenster offen, beendet `minimap stop` nichts: Der Befehl antwortet mit einem geschlossenen Grund, der sagt, was ihn hält, und der Kern läuft weiter (E23).
  - Prüfung: review · Test beider Fälle: Kern und Session laufen nach dem Befehl weiter, Grund und Exitcode geprüft · manual
- [ ] Zwei gleichzeitige Starts (`serve` und App, oder zweimal `serve`) ergeben genau einen Kern und eine Datei der Tür.
  - Prüfung: review · Test mit zwei gleichzeitigen Starts, mehrfach wiederholt · manual

## Comments

# 33: Ein Kern je Profil: `serve` und App teilen einen Prozess

**What to build:** Je Profil läuft genau ein Kern: `minimap serve` und die App nehmen dieselbe Einzelinstanz-Sperre, ein Start der App neben einem Kern ohne Fenster öffnet das Fenster im selben Prozess, und `minimap stop` beendet einen mit `serve` gestarteten Kern.

**Type:** task

**Blocked by:** 32

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 2 · Entscheidungen 14, 17, 18, 23

**Anforderungen:** A1, A25

Befehle außerhalb des Katalogs zweigen vor `parseCli` ab wie `ecs` (`src/main/app/minimap-cli.ts`); an der Tür sind `stop` und die Verwaltung der Tokens weitere Rahmen neben Aufruf und `list` (`src/shared/agent-api/door-frames.ts`, Stand Pull Request #351). Geteilte Dateien mit 32 und 34: `src/main/app/compose.ts`, `src/main/adapters/electron/app-shell.ts`, `src/main/app/minimap-cli.ts`.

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
- [ ] Strg+C im Terminal von `minimap serve` wirkt wie `minimap stop`: Hält eine Session oder ein Fenster den Kern, nennt die Ausgabe als Wort, was ihn hält, und der Kern läuft weiter. Ein zweites Strg+C binnen fünf Sekunden beendet den Kern (A25).
  - Prüfung: critical · E2E je System: Signal bei laufender Session, zweites Signal; Exitcode und Datei der Tür geprüft · manual
- [ ] Wird das Terminal geschlossen, in dem `minimap serve` läuft, endet der Kern. Das ist ein Vorschlag des Autors in A25; die Abnahme bestätigt oder ändert ihn.
  - Prüfung: review · E2E je System mit einem Pseudo-Terminal, das geschlossen wird; Entscheidung des Nutzers im Kommentar des Tickets · manual

## Comments

- 2026-12-25 (Entscheidung des Nutzers): E261: Ein Fenster, das nur noch im Tray liegt, zählt nicht als offen; `minimap stop` und das erste Strg+C beenden den Kern dann. E256 bestätigt das letzte Kriterium: Geht das Terminal zu, endet der Kern. In keinem Kriterium, aber im Plan und im ADR `0059-kern-ohne-fenster-mit-lokaler-tuer`: `minimap stop` verlangt ein interaktives Terminal.
- 2026-12-25 (Entscheidung des Nutzers): E274: Der Hinweis beim Abmelden unter macOS ist nicht Teil dieses Tickets; ihn baut [64](64-hinweis-wenn-der-kern-das-abmelden-am-mac-aufhaelt.md).
- 2026-12-25 (Entscheidung des Nutzers, `abmelden-beendet-kern` und `autopilot-haelt-kern`): E284: Abmelden und Herunterfahren gehören nicht zum Schutz aus E263; der Kern soll dort enden wie die App mit Fenster, auch bei laufender oder ungespeicherter Arbeit. Der gebaute Stand auf `pr-369/agenten-zugriff-33` leistet das nur zum Teil (aus dem Code gelesen, nicht erprobt): Mit laufender Arbeit läuft der Kern bei SIGHUP und bei einem SIGTERM, das nur ihn erreicht, weiter, bis sie zu Ende ist oder das System ihn hart beendet. Bekommen CLI und Kern SIGTERM zugleich, der Regelfall bei systemd, zählt er zwei Bitten und endet sofort, auch mit laufender Session; beim Anhalten eines Dienstes ist das so gewollt (E289), geordnet und bei jedem Weg des Signals macht es 67; unter Windows erfährt er ohne Fenster nichts vom Ende der Sitzung; unter macOS bricht er das Abmelden ab. Den Rest bauen [67](67-der-kern-ohne-fenster-endet-mit-der-sitzung-des-systems.md) (Windows, Linux) und [64](64-hinweis-wenn-der-kern-das-abmelden-am-mac-aufhaelt.md) (macOS). E285: Ein eingeschalteter Autopilot, der gerade nichts startet, hält den Kern nicht; das bestätigt den gebauten Stand. Kein Kriterium dieses Tickets ändert sich.

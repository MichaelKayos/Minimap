---
stage: build
---

# 71: Ausstehenden Shell-Start beim Schließen widerrufen

**What to build:** Wird ein Terminal während der asynchronen Prüfung seines Startordners geschlossen, kann die Shell danach ohne sichtbaren Eintrag starten.

**Type:** bug

**Status:** ready-for-agent

Priorität P0. [Bestätigter Plan](../../terminal/research/terminal-session-p0-lebenszyklus.md).

## Was passiert

Wird ein Terminal während der asynchronen Prüfung seines Startordners geschlossen, kann die Shell danach ohne sichtbaren Eintrag starten.

## Was passieren sollte

Schließen der Shell oder Ende des Fensterbereichs widerruft den offenen Start. Schließen nur des Feldes behält die bestehende Bedeutung.

## Schritte zum Nachstellen

Die Ordnerauflösung oder Typprüfung zurückhalten, das Terminal ausdrücklich schließen und die Antwort anschließend freigeben. Die PTY-Spawns beobachten.

## Entwurf

Die Shell-Anmeldung im Main vor dem ersten Warten an Scope, Shell-ID und Versuchsidentität binden. Bestätigtes Ziel und Spawn gehen nur über den vorhandenen Lifecycle-Ausführer. Abbruch verwendet einen internen typisierten Ergebnispfad.

## Abnahmekriterien

- [x] Ein zunächst fehlschlagender Routentest mit kontrollierter Auflösung belegt nach Close, Reload bzw. Fensterende null Spawns aus dem alten Versuch.
- [x] Ein späteres Erfolgs- oder Fehlerergebnis bleibt ohne Nebenwirkung. Gleichnamige Shells in einem anderen Fenster und gültige Wiederverbindungen bleiben unabhängig.
- [x] Der bereits gestartete Fall benutzt die bestehende Schließ- und Prozessbaumsemantik. Das vorhandene Rückfrage- und Feldverhalten bleibt gleich.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Triage im Integrations-Worktree: Entscheidung P0.2 Nr. 1–3; Abnahmekriterien geprüft. Abhängigkeiten innerhalb dieses Laufs werden vor dem jeweiligen Schreibauftrag integriert.

- 2026-12-11, gebaut in Welle 3 (4e298d55), Prüfung am Ende.

- 2026-12-11, Geprüfter Stand f55ad96f. npm run check bestanden (7.940 Tests, 31 plattformabhängig übersprungen). quality:change gegen 10cf78cf ohne neue Befunde. Fake Electron 173/190 bestanden. Dieselben 17 Fehlschläge wurden auf der unveränderten Basis reproduziert. Gehaltene Typ- und Pfadprüfung, Close/Forget, Reload, Fensterende und zwei Fenster sind in der Route bzw. in Fake Electron abgedeckt. Das Schließen nur des Feldes und bereits laufender Shells wurde getrennt geprüft. Die native P0-Abnahme steht in terminal/57.

- 2026-12-11, Windows-x64-Paket auf `4b0781fb`: Acht Schließvorgänge erreichten den echten ConPTY-Helfer vor bekannter PID und bestätigter Job-Zuordnung. Alle acht PTYs meldeten Exit und keine der acht anschließend erfassten PIDs lebte noch. Das ergänzt die Routentests zum Widerruf vor dem Spawn und prüft das Beenden nach bereits begonnener PTY-Erzeugung. Zeitvorgabe und übrige Plattformabnahme siehe [terminal/57](57-prozessbaum-von-hand-pruefen.md).

- 2026-12-11, vollständiges `npm run check` auf Windows x64 für `8297be3e` mit vier Vitest-Workern bestanden (7.947 Tests bestanden, 31 übersprungen). Protokoll und Plattformstand in [terminal/57](57-prozessbaum-von-hand-pruefen.md).

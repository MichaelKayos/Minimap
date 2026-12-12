---
stage: build
---

# 70: Schreibfreigabe an bestätigtes Prozessende binden

**What to build:** Ein Zeitlimit für das Ende einer alten PTY kann eine Fortsetzung freigeben, obwohl die alte PTY noch als endend geführt wird.

**Type:** bug

**Status:** ready-for-agent

Priorität P0. [Bestätigter Plan](../../terminal/research/terminal-session-p0-lebenszyklus.md).

## Was passiert

Ein Zeitlimit für das Ende einer alten PTY kann eine Fortsetzung freigeben, obwohl die alte PTY noch als endend geführt wird.

## Was passieren sollte

Das Zeitlimit beendet das Warten mit dem bestehenden erneut versuchbaren Busy-Ergebnis. Eine neue Schreibfreigabe braucht das bestätigte Ende der alten Prozessinstanz.

## Schritte zum Nachstellen

Ein Attach trennen, Resume im Wartezustand beginnen und die normale sowie die erzwungene Wartefrist ohne Exit auslösen. Danach ein verspätetes passendes und ein nicht passendes Exit liefern.

## Entwurf

In Terminal-Lifecycle und Session-Zugriff den Ablauf einer Wartefrist vom Prozessnachweis unterscheiden. Eine ungeklärte Instanz samt `/clear`-Nachfolger hält die Schreibsperre. Synthetische Timeout- oder Hostverlust-Ereignisse zählen nur mit zusätzlichem belastbarem Nachweis. Die Prozessbaumregeln aus ADR 0018 gelten weiter.

## Abnahmekriterien

- [x] Ein zunächst fehlschlagender Fixture-Test belegt, dass `give-up` und `lost` kein konkurrierendes Attach oder Resume freigeben.
- [x] Die Anfrage endet innerhalb der vereinbarten Frist mit dem vorhandenen Busy-Ergebnis. Passendes bestätigtes Exit hebt nur die zugehörige Sperre auf. Ein verspätetes, fremdes oder doppeltes Ereignis hat keine weitere Wirkung.
- [ ] Fensterende und App-Quit bleiben zeitlich begrenzt. Die bestehende Behandlung des unabhängigen Claude-Diensts bleibt in `terminal/57` prüfbar.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Triage im Integrations-Worktree: Entscheidung P0.1 Nr. 4–5; Abnahmekriterien geprüft. Abhängigkeiten innerhalb dieses Laufs werden vor dem jeweiligen Schreibauftrag integriert.

- 2026-12-11, gebaut in Welle 2 (4e7f0941), Prüfung am Ende.

- 2026-12-11, Geprüfter Stand f55ad96f. npm run check bestanden (7.940 Tests, 31 plattformabhängig übersprungen). quality:change gegen 10cf78cf ohne neue Befunde. Fake Electron 173/190 bestanden. Dieselben 17 Fehlschläge wurden auf der unveränderten Basis reproduziert. Abgelaufene Wartezeit und unbelegter Helferverlust halten die Schreibsperre. Exakter Exit und belegter ausgebliebener Spawn geben sie frei. Der Windows-Paketbefund und weitere native Abnahmen stehen in terminal/57.

- 2026-12-11, Windows-x64-Nachlauf. Die Paketbasis startete den ConPTY-Helfer neu, blieb aber beim Attach der Session ohne alten Exit-Nachweis gesperrt. Der Helfer meldet jetzt die bestätigte Job-Zuordnung zur konkreten PTY. Nach Helfer-Exit prüft Main diese PID berührungslos und gibt den direkten Schreiber nur bei `ESRCH` frei. Eine noch lebende oder nicht bestätigte PID liefert keinen Beleg. Das neue Paket verband automatisch in 2.355 ms, mit neuer Helfer-PID und sichtbarer Ausgabe. Siehe [terminal/57](57-prozessbaum-von-hand-pruefen.md).

- Paketwiederholung: Der alte Schreiber 46400 war beendet, der neue Helfer 50112 startete eine neue PTY (51396) und die Ausgabe war ohne Klick nach 2.409 ms sichtbar. `artifacts/windows-lifecycle-followup/helper-repeat.log`.

- 2026-12-11, vollständiges `npm run check` auf Windows x64 für `8297be3e` mit vier Vitest-Workern bestanden (7.947 Tests bestanden, 31 übersprungen). Protokoll und Plattformstand in [terminal/57](57-prozessbaum-von-hand-pruefen.md).

- 2026-12-12, Windows x64, Paketprobe dieses Zweigs. Reload und Close siehe terminal/57. Eine Shell mit Kindprozess belegt weder das Verhalten beim Beenden einer angehängten Session noch das Verhalten des unabhängigen Dienstes auf macOS oder Linux. Das plattformübergreifende Kriterium bleibt offen.

- 2026-12-12, Nachtrag `36f6d446` zu terminal/72. Wenn der Helfer das Ende ohne gültige Zahl meldet, liefert der Adapter keinen Nachweis `root-exited`. Eine verspätete oder fehlende Zahl darf keinen weiteren Schreiber zulassen.

---
title: "Release-Workflow"
description: "Ein von Hand gestarteter Workflow baut Minimap für macOS, Windows und Linux als Test-Build oder als geprüften Release-Entwurf auf GitHub."
epic: "releasing-and-publishing"
---

# Release-Workflow

Wie aus einem Stand ein veröffentlichtes GitHub-Release wird. Heute baut jeder lokal mit `--publish never`; es gibt keine Tags und keine Releases. Das Feature [Updates](../updates/spec.md) braucht die Pakete und den Update-Feed (`latest*.yml`, Blockmaps) an jedem Release.

## Gesetzt (aus dem Grilling von Updates, 2026-12-12)

- Der Workflow baut macOS, Windows und Linux parallel und lädt Pakete, `latest*.yml` und Blockmaps als **Entwurf** eines Releases hoch. Veröffentlicht wird von Hand; ein öffentliches Release ist eine eigene Entscheidung.
- Nur Pakete aus dem Release-Entwurf haben den Updater an (Kennung beim Bauen, `updates/02`).
- Volle Releases sind der Kanal für alle; Vorabversionen nur mit Einstellung. Das erste öffentliche Release erscheint als volles Release mit „Early Access“ im Titel.
- Ziele: Windows NSIS pro Benutzer, macOS `.zip` (ad hoc signiert), Linux AppImage ([ADR 0020](../../docs/adr/0020-selbst-aktualisieren-mit-electron-updater.md)).

Der Start durch einen Tag `v*` aus dem Grilling von Updates ist durch Entscheidung 2 unten ersetzt.

## Entscheidungen

Aus dem Grilling [01](issues/01-grilling-release-workflow.md), 2026-12-15.

1. **Erst Test-Build, dann Release.** Der Installer entsteht zuerst ohne Release-Ablauf als Test-Build (Ticket 02). Version, Tag und Release-Entwurf folgen danach (Ticket 04).
2. **Nur von Hand.** Der Workflow startet nur über „Run workflow“ (`workflow_dispatch`), nie durch einen Push und nie durch einen Tag.
3. **Ein Workflow, zwei Arten.** `pakete.yml` fragt beim Start nach der Art: **Test-Build** oder **Release-Entwurf**. Beide nutzen dieselben Bau-Jobs.
4. **Alle drei Plattformen.** Windows NSIS-Installer x64, macOS `.zip` für Apple silicon (ad hoc signiert, ohne Developer ID), Linux AppImage x64. Keine `.dmg`, `.deb` oder `.rpm`.
5. **Windows-Installer.** Pro Benutzer, One-Click, ohne Administratorrechte. Startmenü-Eintrag, keine Desktop-Verknüpfung. Benutzerdaten bleiben beim Deinstallieren erhalten.
6. **Prüfen, was Nutzer bekommen.** Nach dem Bau installiert Windows den Installer still (`/S`), prüft mit `check-win-package.mjs`, startet mit `smoke-win-package.mjs`, deinstalliert still und prüft, dass Programmordner und Eintrag in der Registry weg sind. macOS entpackt die `.zip` (ohne Download-Markierung; Gatekeeper bleibt eine Prüfung von Hand) und führt `check-mac-package.mjs` und `smoke-mac-package.mjs` aus. Linux startet das AppImage mit `smoke-linux-package.mjs` unter `xvfb-run`.
7. **Version im Test-Build.** Der Workflow setzt sie nur für den Bau auf `<Version aus package.json>-ci.<Laufnummer>`, etwa `0.1.0-ci.12`. `package.json` im Repository bleibt unverändert. Test-Builds haben den Updater aus.
8. **Ablage des Test-Builds.** Workflow-Artefakte mit `SHA256SUMS.txt`, kein Release, kein Tag. Eine Anleitung für Tester gibt es vorerst nicht.
9. **`appId`.** Test-Builds behalten `local.minimap`. Vor dem ersten Release-Entwurf wird sie dauerhaft geändert (Ticket 03); wer davor einen Test-Build installiert hat, deinstalliert ihn unter Windows von Hand, unter macOS beginnt die App mit leeren Einstellungen.
10. **Versionsschema.** SemVer mit `0.x`, solange Minimap Early Access ist: `0.2.0`, Korrekturen `0.2.1`, Vorabversionen `0.3.0-beta.1`.
11. **Version erhöhen.** Ein Release-PR gegen `main` erhöht die Version in `package.json`. Danach startet jemand den Release-Entwurf auf diesem Commit und gibt die Version ein. Passt sie nicht zu `package.json`, bricht der Workflow ab. Der Workflow committet nie selbst.
12. **Wer startet.** Alle Collaborators des Repositorys, ohne weitere Freigabe. Der gewählte Commit muss in `main` liegen, sonst bricht der Workflow ab.
13. **Prüfungen vor dem Release-Entwurf.** Der Workflow ruft `checks.yml` und `electron-e2e.yml` am gewählten Commit auf (`workflow_call`) und baut erst, wenn beide grün sind. Test-Builds überspringen sie und prüfen nur nach Entscheidung 6.
14. **Alles oder nichts.** Die Bau-Jobs veröffentlichen nichts (`--publish never`) und legen ihre Dateien als Artefakte ab. Ein letzter Job sammelt sie und legt erst dann den Tag `v<Version>` und den Entwurf an. Scheitert eine Plattform, auch Linux, entstehen weder Tag noch Entwurf. Ein Tag entsteht so nur für einen gelungenen Bau.
15. **Vorabversionen.** Enthält die Version einen Bindestrich, markiert der Workflow den Entwurf als Pre-release.
16. **Prüfsummen und Herkunft.** Der Entwurf trägt eine `SHA256SUMS.txt` und eine Herkunftsbescheinigung von GitHub (`actions/attest-build-provenance`), prüfbar mit `gh attestation verify`. Sie ersetzt keine Signatur.
17. **Text des Releases.** Englisch. Vorerst kein `CHANGELOG.md` (Ticket 05). Der Workflow legt einen festen Text an: Version, Hinweise zu SmartScreen und Gatekeeper, wie man Prüfsummen und Herkunft kontrolliert. Wer veröffentlicht, ergänzt den Inhalt vorher im Entwurf von Hand. Der Text erscheint später in der App (`updates/05`).
18. **Rechte.** Nur der letzte Job bekommt `contents: write` und `attestations: write` (mit `id-token: write`), alle Bau-Jobs lesen nur. Actions von Fremden werden auf einen Commit-SHA festgelegt. Signier-Secrets aus `security/05` kommen später in eine Umgebung `release`.

## Beta-Releases (Runde 2, 2026-12-16)

Der Test-Build reichte nur als Artefakt in Actions; Nutzer sollen Betas als GitHub-Release herunterladen können. Diese Entscheidungen ziehen einen Teil von Ticket 04 vor und weichen für die Beta-Phase von 10, 11 und 13 ab; 04 bleibt für volle Releases mit Updater.

19. **Art „Beta-Release“.** `pakete.yml` bekommt neben „Test-Build“ die Art „Beta-Release“ (Ticket 06). Sie baut wie der Test-Build und legt danach einen Release-**Entwurf** an. Veröffentlicht wird von Hand (wie 14 und 17).
20. **Version.** `package.json` bleibt `0.1.0`, kein Release-PR je Beta. Die Version im Paket ist `<package.json>-beta.<Laufnummer>`, etwa `0.1.0-beta.7`: eindeutig und aufsteigend. Der Commit-Hash steht nicht in der Version (nicht ordnungsfähig), sondern in Dateinamen und Text.
21. **Namen.** Dateinamen wie im Test-Build mit Hash: `Minimap-Setup-0.1.0-beta.7-9da0949-x64.exe`, `Minimap-0.1.0-beta.7-9da0949-arm64-mac.zip`, `Minimap-0.1.0-beta.7-9da0949-x86_64.AppImage`, dazu `SHA256SUMS.txt`. Tag `v0.1.0-beta.7`, Titel „Minimap 0.1.0 Beta 7 (9da0949)“.
22. **Pre-release.** Jede Beta ist auf GitHub als Pre-release markiert. Ein späteres `0.1.0` gilt nach SemVer als neuer als jede `0.1.0-beta.N`.
23. **Prüfungen.** Vor dem Bau laufen `checks.yml` und `electron-e2e.yml` (alle Systeme) am gewählten Commit; erst wenn beide grün sind, wird gebaut. Der Commit muss in `main` liegen.
24. **Text und Herkunft.** Englischer fester Text: Version, Commit, Hinweise zu SmartScreen und Gatekeeper, Prüfen der Prüfsummen; Herkunftsbescheinigung wie 16. Kein Update-Feed (`publish: null` bleibt), Updater aus.
25. **`appId` vorher.** Vor der ersten Beta wird die `appId` auf `io.github.michaelkayos.minimap` geändert und die GUID des Windows-Installers fest in `nsis.guid` geschrieben (Ticket 03). Die Benutzerdaten hängen am Produktnamen `Minimap` und bleiben. Wer einen Test-Build installiert hat, deinstalliert ihn vor der ersten Beta einmal; das steht im Text der ersten Beta.

## Plattformen unabhängig (Runde 3, 2026-12-16)

Der erste Beta-Lauf scheiterte, weil ein einziger macOS-Job keinen Runner bekam; dann entstand gar nichts. Diese Entscheidungen (26 bis 29) ersetzen für Beta-Releases Entscheidung 14 („alles oder nichts“) und schärfen 23.

26. **Prüfungen je Plattform.** Die systemübergreifenden Prüfungen (Schnellprüfung; ESLint, Unit-Tests mit Coverage und fallow unter Linux; Node 26) sind Voraussetzung für alle drei Pakete. Darüber hinaus wartet jedes Paket nur auf die Prüfungen seines Systems: Windows auf „Plattform (windows)“ und den E2E-Strang Windows, macOS auf „Plattform (macos)“ und den E2E-Strang macOS, Linux auf den E2E-Strang Linux. Ein rotes oder ausbleibendes macOS hält Windows und Linux nicht auf.
27. **Entwurf mit einem Teil.** Der Entwurf entsteht, sobald mindestens ein Paket gebaut, installiert und gestartet wurde. `SHA256SUMS.txt` und Herkunftsbescheinigung decken die vorhandenen Pakete ab. Der Text nennt die fehlenden Systeme („not included in this build“).
28. **Nachliefern.** „Re-run failed jobs“ im selben Lauf (gleiche Version) ergänzt den bestehenden Entwurf: fehlende Pakete werden angehängt, `SHA256SUMS.txt` und Text neu geschrieben. Ist das Release schon veröffentlicht, bricht der Job ab; gibt es einen Entwurf mit dieser Version aus einem anderen Lauf, ebenso.

29. **macOS ohne E2E vor einer Beta.** Das Konto hat fünf macOS-Runner für alle Branches; der macOS-E2E-Strang allein braucht sechs Jobs, und GitHub meldet zusätzlich knappe arm64-Runner. Vor einer Beta prüfen unter macOS nur „Plattform (macos)“ (Unit-, Komponenten-, PTY-Tests, Paket und Start) und der Paket-Job (Installieren und Starten). Die macOS-E2E laufen nachts auf `main`. Ändert 26 für macOS.

## Tickets

[issues/](issues/)

- [02](issues/02-test-build-fuer-drei-plattformen.md) Test-Build für drei Plattformen
- [03](issues/03-app-id-festlegen.md) `appId` dauerhaft festlegen
- [04](issues/04-release-entwurf.md) Release-Entwurf
- [05](issues/05-changelog.md) Changelog
- [06](issues/06-beta-release.md) Beta-Release
- [07](issues/07-plattformen-unabhaengig.md) Plattformen unabhängig

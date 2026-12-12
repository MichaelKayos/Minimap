# 13: Codex im gepackten Minimap abnehmen

**What to build:** Mit berechtigten Testkonten den vollständigen nativen Codex-Ablauf in den freigegebenen Desktop-Paketen nachweisen und die wirksamen Grenzen je Plattform und Konto festhalten.

**Type:** review

**Blocked by:** 07, 08, 09, 10, 11, 12

**Status:** needs-triage

## Umfang

- Windows x64 und macOS arm64 getrennt abnehmen. Linux braucht vor eigener Aktivierung denselben Nachweis. Die Produktprobe für Dokument- und Code-Arbeit läuft getrennt von automatisierten Tests mit Testfixtures.
- Testdaten in einem temporären Ordner und Worktree verwenden. Den lokalen Checkout und das produktive Profil aus dem Lauf heraushalten.

## Abnahmekriterien

- [ ] Ein berechtigtes Testkonto führt im gepackten Minimap den bestätigten Abo-Pfad aus. Falsches oder abgelaufenes Konto, erschöpftes Kontingent, fehlende Laufzeit und Abmeldung zeigen einen verständlichen Zustand. Der Versuch löst keine API-Abrechnung als Ausweichpfad aus.
- [ ] Eine Person ohne Terminal-Erfahrung verbindet ein Konto, startet im richtigen Ordner, stellt eine Frage, findet eine wartende Session wieder und prüft das Ergebnis über seinen Dateibezug.
- [ ] Eine Entwicklerin prüft im gewählten Worktree einen Plan, genehmigt Änderungen und einen Test getrennt, öffnet den zunächst fehlschlagenden Test und prüft Reparatur, erneuten Test und tatsächlichen Diff. Eine Zeilenreferenz führt zurück in den Entwurf. Die Arbeitskopie bleibt nach dem Beenden verfügbar.
- [ ] Während einer offenen Freigabe lässt sich ein nächstes Modell samt Aufwand wählen. Freigabe und aktiver Lauf behalten die wirksame Konfiguration. Ablehnen verhindert die konkrete Aktion. Ein erneuter Versuch erfordert eine neue Entscheidung.
- [ ] Bei Renderer-Neuladen, erneutem Öffnen desselben Ordners und Laufzeitverlust bleiben Verlauf und zuletzt bestätigtes Ergebnis nachvollziehbar. Kein Prüffall sendet eine ungewisse Aktion oder eine alte Freigabe erneut.
- [ ] Datei- und Skill-Auswahl zeigen verifizierte Anbieterfähigkeiten. Bei fehlender Unterstützung sind Optionen verständlich eingeschränkt. Drag-and-drop übernimmt nur die zulässigen Bezüge oder ausdrücklich angehängten Inhalte beim Senden.
- [ ] Ergebnisliste nennt Desktop-Paketversion, Codex-Version, Kontoart, Betriebssystem, Berechtigungsprofil und bestandene oder offene Nachweise. Bereinigte Testprotokolle enthalten keine Tokens, privaten Dateiinhalte oder Kontokennungen. Kombinationen mit ungeklärten Sperren bleiben deaktiviert.
- [ ] Tastatur und Screenreader prüfen Statuswechsel, Composer und Auswahlmenüs, Freigabe ohne Fokusdiebstahl sowie Rückkehr aus Quelltext und Diff. Die Abnahme nennt geprüfte Systeme und offene Abweichungen ausdrücklich.
- [ ] Paketprüfung und relevante Repo-Checks sind protokolliert. Die Freigabeentscheidung unterscheidet intern nutzbare Lesevorschau, verifizierte Code-Arbeit und weitere Anbieter.

## Comments

- Windows x64, Minimap 0.1.0, Electron 45.7.0. Das Paket ließ sich erstellen. Die Paketprüfung fand die erwarteten nativen Bibliotheken und das Lizenzverzeichnis. Der Starttest mit Ersatz-CLI fand die erwartete Terminalausgabe im Feld nicht (`Das Terminal zeigt „Rauchzeichen aus dem Paket“ nicht`). Derselbe Fehler trat auf dem unveränderten Stand `324d9e2c` auf. Der direkte Aufruf `node scripts/package/smoke-win-package.mjs` umgeht das Problem mit dem Leerzeichen im Node-Pfad des Windows-Hilfsskripts.
- Der Codex-Adapter ist auf Windows x64, CLI 0.175.0 und das Leseprofil begrenzt. Die Abo-Probe aus 01/02 lief separat. Eine erneute Anmeldung im gepackten Minimap mit einem Testkonto sowie die Prüfung der Barrierefreiheit und der macOS-Paketlauf stehen aus. Die Freigabe für Code-Arbeit braucht den Nachweis, dass jede einzelne Aktion durch die Laufzeit begrenzt wird. Die Tests mit Ersatzanbieter reichen dafür nicht aus.
- Sieben Chromium-Prüfungen mit Testdaten bestanden: Tastaturbedienung auf Deutsch und Englisch, Kontext und Fokus bei 1030 und 1280 Pixeln, gemischter Workspace mit Wiederherstellung, Dateien und Skills sowie Änderungsvorschau bei 1080 und 360 Pixeln. Bei 14–16 bleibt die Abhängigkeit von der Paketabnahme bestehen.
- Beim isolierten Nachlauf von `node scripts/package/smoke-win-package.mjs` startete das Paket, zeigte die erwartete Terminalausgabe und beendete alle Prozesse. Die vollständige Electron-Stufe mit Ersatz-CLI meldete 205 von 212 bestandenen Fällen und eine zusätzliche Vertragsverletzung (`Ereignis shell.exit passt nicht zum Vertrag: exit.code: erwartet number`). Alle sieben betroffenen Fälle bestanden separat, einschließlich des Shell-Exit-Tests. Der gemeinsame Lauf blieb rot.

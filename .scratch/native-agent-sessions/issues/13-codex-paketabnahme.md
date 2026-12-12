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

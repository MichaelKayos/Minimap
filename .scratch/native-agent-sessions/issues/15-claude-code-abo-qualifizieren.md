# 15: Claude Code für native Abo-Sessions qualifizieren

**What to build:** Klären, ob sich das unveränderte Claude Code mit Anbieteranmeldung und verlässlicher strukturierter Steuerung unter den Bedingungen des geplanten Minimap-Vertriebs anbieten lässt. Den Adapter erst nach positivem Nachweis integrieren.

**Type:** task

**Blocked by:** 13

**Status:** needs-triage

[Claude Code Legal and Compliance](https://code.claude.com/docs/en/legal-and-compliance) · [Programmatische CLI](https://code.claude.com/docs/en/headless) · [Claude Plan und SDK](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan)

## Abnahmekriterien

- [ ] Die Entscheidung beschreibt die konkrete Nutzung des unveränderten Claude Code, den Anbieter-Anmeldeweg, die verfügbaren offiziellen Authentifizierungsarten, die direkte Abrechnung und die Vertriebsform von Minimap. Die Zulässigkeit des konkreten Wrappers ist aus der anwendbaren Anbieterregel oder einer Anbieterbestätigung nachvollziehbar. Bleibt sie unklar, lautet die Entscheidung `blockiert`.
- [ ] Nur bei bestätigtem Integrationspfad wird mit eigenem, hierzu berechtigtem Testkonto und offizieller Browser-Anmeldung ein tatsächlich aus dem Abo gedeckter Auftrag nachgewiesen. Der Versuch erfasst und vermittelt keine Claude.ai-Zugangsdaten oder Tokens. Auch mit API-Zugangsdaten in der Testumgebung gibt es keinen automatischen Wechsel zur API-Abrechnung.
- [ ] Im bestätigten Pfad belegt ein isolierter Versuch auf Windows x64 und macOS arm64 echte strukturierte Rückfragen, Freigaben innerhalb desselben Auftrags, Ablehnung, Abbruch, Session-Fortsetzung und nachvollziehbare Prozessausgänge. Die Code-Freigabe braucht dieselben Scope- und Diff-Nachweise wie beim ersten Adapter. Minimap verändert die Claude-Konfiguration nicht eigenmächtig.
- [ ] Das Ergebnis dokumentiert unterstützte Modelle, Aufwandsstufen, Datei- und Skill-Fähigkeiten je geprüfter Laufzeit, Plattform und Konto. Die bereinigten Ereignis-Fixtures und die Freigabeentscheidung enthalten keine Credentials oder personenbezogenen Werte. Negative und noch ungeprüfte Fälle bleiben als solche erkennbar.
- [ ] Bei bestätigtem Abo-Pfad und bestandenem Vertragstest läuft der Adapter über den gemeinsamen Anbieter-Port und dieselbe native Oberfläche. Die Abnahmesuite schützt die gemeinsam genutzten Zustände und stellt nur bestätigte Fähigkeiten bereit. Bei fehlender Bestätigung dokumentiert das Ticket den Blocker und den erforderlichen nächsten Nachweis. Die native Claude-Abo-Option bleibt in diesem Fall deaktiviert. Eine reguläre Terminal-Session hat ihren bisherigen Startweg.

## Comments

- 13. Dezember 2026, Windows x64, Minimap 0.1.0, Electron 45.7.0, Claude Code 2.1.346, Modellwahl Sonnet. Im regulären Paket mit einem von der CLI erkannten Claude.ai-Abo und einem temporären Git-Projekt geprüft. Beim ersten Versuch meldete die Statusabfrage Bereitschaft, der Auftrag scheiterte jedoch an einer abgelaufenen OAuth-Sitzung. Es wurde keine Aktion ausgeführt. Nach erneuter Anmeldung durch den Nutzer gelang derselbe Auftrag im selben Chat. Claude las die Testdatei, die Änderung blieb bis zur Zustimmung aus und der Testbefehl erforderte eine zweite Zustimmung. Der zunächst fehlschlagende Test meldete danach `DOUBLE_OK`. Der Kontrolllauf mit Node bestätigte das Ergebnis. Claude übermittelte die Ausgabe und den Abschluss, aber keinen numerischen Exit-Code. Im selben Fenster waren die Verläufe beider Anbieter sichtbar. Die tatsächliche Abrechnung, ein Kontingentfehler, weitere Plattformen und die Vertriebsprüfung bleiben offen. Die [Bedingungen für den Betrieb von Claude Code in Produkten](https://code.claude.com/docs/en/legal-and-compliance) gesondert prüfen.

- 13. Dezember 2026, Windows x64, Claude Code 2.1.346. [Lokale Prüfung](../research/lokale-laufzeitpruefung.md) mit simulierter Anmeldung und lokaler Modell-Gegenstelle bestanden. Die CLI hat gelesen, eine Rückfrage gestellt, ein Bild erhalten, eine Änderung vorgenommen und eine zweite nach Ablehnung verworfen. Ein Bash-Test lief erst nach der ausdrücklichen Shell-Wahl und einer einzelnen Zustimmung. Derselbe Befehl wurde nach neuer Anfrage abgelehnt. Im Paket mit Ersatz-CLI kamen die Datei- und die Befehlsentscheidung beim laufenden Prozess an. Kein echter Abo-Auftrag, keine Prüfung der Abrechnung, kein macOS-Nachweis.
- Der gemeinsame Lauf von `npm run check` meldete „9317 passed, 37 skipped“, danach vier Befunde bei `fallow health` (NativeDecision, NativeOptions und Anbieterantwort). Nach der Aufteilung und dem zweiten Messlauf mit 198 bestandenen Fällen und einem übersprungenen Datei-Symlink-Test bestanden `npm run quality` und `npm run quality:change` mit der zusammengeführten Abdeckung.

- 12. Dezember 2026, `npm run check` mit Zeitüberschreitungen in drei Regeltests, „3 failed, 9222 passed, 35 skipped“. Die Nachläufe der betroffenen Dateien bestanden. Details unter [Paketabnahme](13-codex-paketabnahme.md). Der Anbieterwechsel mit Testdaten bestand in Chromium und WebKit.

- 12. Dezember 2026, auf Nutzerwunsch als Textvorschau über die installierte CLI in PR 34 integriert. Die Anmeldung verbleibt bei Claude Code. Kein Anmeldefenster, kein Logout und kein Token-Speicher in Minimap. [Nachweise und Grenzen](../research/lokale-laufzeitpruefung.md). Mit Testdaten geprüft. Die Abnahme mit eigenem Konto, die Abrechnung und der Vertriebsnachweis bleiben offen. Es gibt keine Freigabe für Code-Arbeit.

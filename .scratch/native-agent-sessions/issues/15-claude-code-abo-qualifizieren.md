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

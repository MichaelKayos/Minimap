# 14: Antigravity ACP als zweiten Anbieter qualifizieren

**What to build:** Die unveränderte Antigravity CLI mit persönlicher Google-Anmeldung als zweiten Adapter an denselben nativen Session-Vertrag anschließen. Den Umfang je Betriebssystem anhand echter Abo- und Laufzeittests freigeben.

**Type:** task

**Blocked by:** 13

**Status:** needs-triage

[ACP-Schnittstelle](https://antigravity.google/docs/cli/acp/) · [Antigravity-Bedingungen § 6](https://antigravity.google/terms/) · [Hauptspezifikation](../spec.md)

## Abnahmekriterien

- [ ] Die Testperson meldet sich über die offizielle CLI mit eigenem, berechtigtem Google-Konto an. Der Adapter nutzt die unveränderte Laufzeit über ACP. Zugangsdaten bleiben bei der Anbieter-Software. Die Entscheidung über Installation, Ausführung und Vertriebsform nennt die einschlägigen Anbieterbedingungen.
- [ ] Ein tatsächlich abgeschlossener Auftrag über den dokumentierten Plan-Pfad belegt Abo-Nutzung für das geprüfte Konto. Die Probe zeigt, dass fehlende Anmeldung, unberechtigte Modelle und vorhandene API-Schlüssel in der Testumgebung keinen automatischen Wechsel zur API-Abrechnung auslösen.
- [ ] Auf Windows x64 und macOS arm64 läuft dieselbe Abnahmesuite wie beim Codex-Adapter für Stream, Status, Unterbrechen, Wiederanbindung, Fortsetzen und Berechtigungen. Die Code-Freigabe benötigt wirksame Ordnergrenzen, getrennte Datei- und Befehlsfreigaben, beobachtete Dateieffekte und Exit-Codes.
- [ ] Für Modell- und Aufwandswechsel, Rückfragen, Dateireferenzen, Anhänge und Skills wird jede tatsächlich angebotene Fähigkeit mit der verbundenen ACP-Version geprüft. Die gemeinsame Oberfläche verwendet den Anbieter-Port und zeigt nur die bestätigten Fähigkeiten.
- [ ] Eine bereinigte Kompatibilitäts- und Ergebnistabelle nennt CLI-/Protokollversion, Kontoart, Plattform, Ergebnis und offene Blocker. Nicht nachgewiesene Funktionen bleiben deaktiviert. Ohne bestätigten Abo-Pfad bleibt der Adapter deaktiviert. Ohne Code-Nachweis wird die Kombination höchstens für das bestätigte Leseprofil aktiviert.

## Comments

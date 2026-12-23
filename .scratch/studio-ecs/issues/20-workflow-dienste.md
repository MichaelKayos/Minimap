# 20: Dienste, Git und Kompensation absichern

**What to build:** Befehle, Skripte, Git, Dateien, Netzwerk und Benachrichtigungen zeigen Ziel, Rechte, Isolation, Kostenrahmen und konfigurierten Rückweg.

**Type:** task

**Plan:** [Entscheidungen D4, D6, D11](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 17, 18

**Status:** ready-for-agent

## Umsetzungsschnitt

Nur Modell- und Prüfzugriff für die vorhandenen Dienst-, Git- und Kompensationspfade ergänzen. Freigabe unmittelbar vor jeder Wirkung erneut prüfen. Bereits ausgelöste Aktionen nicht blind wiederholen. Tests ausschließlich mit Port-Fakes.

## Abnahmekriterien

- [ ] Eine entzogene Freigabe stoppt vor der Außenwirkung. Vorschau, Export und Journal enthalten keine Geheimniswerte.
  - Prüfung: critical · Widerruf vor Versand führt zu null Anfragen · manual
- [ ] Nach unklarem Ausgang findet keine automatische Wiederholung statt. Kompensation erfordert eine konfigurierte Gegenaktion mit Vorschau.
  - Prüfung: critical · Unklarer Ausgang hält den Auftrag an · manual
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Testadapter für Dienst, HTTP und Git mit Zeitüberschreitung und Widerruf zwischen Planung und Ausführung · manual

## Comments

21.12.2026 · Übergabe an den Autopilot. Bestehende Dienstwege mit Testadaptern prüfen.

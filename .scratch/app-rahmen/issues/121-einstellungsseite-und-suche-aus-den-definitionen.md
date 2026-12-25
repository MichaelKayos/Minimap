# 121: Einstellungsseite und Suche aus den Definitionen

**What to build:** Das Fenster zeichnet die Einstellungsseite und ihren Suchindex aus den Definitionen statt aus `SETTINGS_GROUPS` und dem von Hand gepflegten Index.

**Type:** task

**Blocked by:** 120, 133, 137, 138, 139, 140, erweiterungen/94

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 10, 63, 82, 135, 147

**Anforderungen:** A15

Kein Clickdummy (E63). Gliederung nach `app-rahmen/specs/einstellungen-neu.md`; die Seite aus app-rahmen/84 bis 90 ist gebaut (Stufe `verify`), dieses Ticket stellt ihre Quelle um. Nach E147 bleibt die Schicht im Kern; eine Erweiterung `settings` aus Pull Request #357 ist nur die Seite. Dieses Ticket und Ticket 53 von #357 (Umzug der Einstellungen) nicht nebeneinander bauen; die Erhebung empfiehlt dieses zuerst.

## Abnahmekriterien

- [ ] Jede Definition erscheint als Zeile ihrer Art in ihrer Gruppe; die Seite nennt die Geltung als Wort, bei `folder` auch, ob der Wert geteilt wird oder lokal bleibt.
  - Prüfung: standard · Komponententest je Art und je Geltung · manual
- [ ] Die Suche findet jede Definition über Titel und Suchwörter; die Definitionen einer abgeschalteten Erweiterung verschwinden von Seite und Suche, ihre Werte bleiben.
  - Prüfung: standard · Test mit dem Schalter einer Erweiterung · manual
- [ ] Ein Platz `settingsSection` zeichnet weiter eigene Bedienelemente und speichert über die Schicht.
  - Prüfung: standard · Test mit einer Erweiterung aus `fixtures/` · manual
- [ ] Bedienbar mit der Tastatur, Status als Wort, schmale Flächen, beide Sprachen; kein Hinweissatz und kein erklärender Tooltip.
  - Prüfung: review · Live-Prüfung (die Live-Prüfung in der laufenden App) in beiden Sprachen und bei schmaler Breite · manual
- [ ] Ein Schreibfehler zeigt sich an der Zeile als Wort.
  - Prüfung: standard · Komponententest mit `failed` · manual

## Comments

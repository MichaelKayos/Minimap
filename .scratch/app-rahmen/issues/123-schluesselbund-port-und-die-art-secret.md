# 123: Schlüsselbund-Port und die Art `secret`

**What to build:** Ein Port für den Schlüsselbund des Systems hält die Werte der Art `secret`; die Datei hält nur einen Verweis.

**Type:** task

**Blocked by:** 118

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 4, 82, 134

**Anforderungen:** A14, A28

## Abnahmekriterien

- [ ] Schreiben legt den Wert im Schlüsselbund ab (Windows, macOS, Linux mit Anzeige); Lesen über jede Tür antwortet mit „gesetzt“ oder „nicht gesetzt“, nie mit dem Wert.
  - Prüfung: critical · Konformitätstest des Ports je System; Test der Operationen · manual
- [ ] Ohne Schlüsselbund (etwa Linux ohne Anzeige) antwortet Schreiben mit einem geschlossenen Grund; ein Klartext in einer Datei entsteht nie.
  - Prüfung: critical · Test mit einem Port, der „nicht verfügbar“ meldet · manual
- [ ] Der Umzug eines Klartextwerts in den Schlüsselbund ist ein Baustein mit Sicherung: Scheitert er, bleibt der alte Wert unverändert liegen, und das Fenster zeigt es als Wort. Die drei Stellen aus E134 ziehen damit im Schritt ihres Tickets um: `ollamaMcpServers[].env` und `ollamaFolderMcpServers[].env` in 133, die Variablen aus `cli-calls.json` in 138.
  - Prüfung: critical · Test des Bausteins mit einem Profil alter Form und einem Schlüsselbund, der scheitert · manual
- [ ] Ein Geheimnis erscheint in keinem Log, Journal oder Ereignis.
  - Prüfung: critical · Test sucht den Wert in allen drei · manual

## Comments

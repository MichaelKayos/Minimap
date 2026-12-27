# 02: Clickdummy der Gruppe „MCP-Server“

**What to build:** Clickdummy der Einstellungsgruppe „MCP-Server“ mit der Clickdummy-Werkbank unter `.scratch/mcp-server/prototype/einstellungen/`, mit allen Zuständen aus Q3, Q4, Q13 und Q19, zur Abnahme durch den Nutzer.

**Type:** prototype

**Status:** resolved

Plan: [spec.md](../spec.md), Q3, Q4, Q5, Q9, Q10, Q13, Q19, Q20. Rezept: `docs/howto/clickdummy.md`, Skill `ui-clickdummy`. Darf auf `feature/erweiterungen` aufsetzen (Q8), damit die Gruppe neben „Erweiterungen“ steht.

## Abnahmekriterien

- [ ] Einstieg `.scratch/mcp-server/prototype/einstellungen/main.ts` mit `mountClickdummy`, Entwurf als `.vue` aus echten Komponenten der Seite Einstellungen, Texte aus dem Katalog `src/shared/i18n/` (de und en), README mit Hash-Links.
  - Prüfung: standard · Die Werkbank zeigt die Gruppe mit Neuladen und als statische Datei; `src/` importiert nichts aus dem Clickdummy · manual
- [x] Abschnitte in der Reihenfolge aus Q19: Endpunkt, Server, Im Projekt, Ohne laufende App (stdio, zugeklappt); die Gruppe „MCP-Server“ steht neben „Erweiterungen“ in der Gliederung.
  - Prüfung: review · Reihenfolge und Gliederung wie Q19 · manual
- [x] Zustände als benannte `states`: Endpunkt *aus*, *startet*, *läuft auf Port 47615*, *Port belegt*, *gestoppt*; Server ein und aus; Projektdatei *nicht eingerichtet*, *eingerichtet*, *abweichend*; ohne offenen Ordner.
  - Prüfung: standard · Jeder Zustand ist über einen Hash-Link erreichbar und zeigt sein Wort · manual
- [x] Diff-Dialog für „Einrichten …“ und „Entfernen …“, auch für einen abweichenden Eintrag; Zeile zum Kopieren des Tokens (`export MINIMAP_MCP_TOKEN=…` und PowerShell-Form unter `host=win32`); „Token erneuern“ mit Rückfrage.
  - Prüfung: review · Diff zeigt nur die eigenen Einträge; die Rückfrage nennt, dass Verbindungen getrennt werden · manual
- [x] Lastdaten: zwölf verbundene Clients und 200 Aufrufe je Server; lange Client-Namen; schmale Breite (700 px).
  - Prüfung: standard · Keine abgeschnittenen Zustandswörter, Liste bleibt bedienbar · manual
- [x] Der Nutzer nimmt den Clickdummy ab; Abweichungen von Q19 stehen in der Spec.
  - Prüfung: critical · Abnahme des Nutzers unter `## Comments` · manual
  - Beleg: manuell · Nutzer hat am 2026-12-18 abgenommen, Antworten als Q22–Q29 in der Spec

## Comments

- 2026-12-18: Erste Runde gebaut: [prototype/einstellungen/](../prototype/einstellungen/README.md) (`npm run clickdummy -- mcp-server/einstellungen`). Zustände und Hash-Links im README; offene Fragen an den Nutzer stehen noch aus. Abnahme ausstehend.
- 2026-12-18: Vom Nutzer abgenommen; die acht offenen Fragen sind als Q22–Q29 in der Spec entschieden. Kriterium 1 bleibt offen: Die Texte stehen als Entwurf in `prototype/einstellungen/texte.ts` (wie im Clickdummy der Erweiterungen) und wandern mit Ticket 07 in den Katalog. Lauffähig erst nach dem Merge von PR #49 (nutzt dessen Komponenten). Gesehen auf Bildschirmfotos bei 1280, 1030 und 700 px; die Klick-Aktionen sind verdrahtet, aber nicht von Hand durchgeklickt. Befunde für 07: `SETTINGS_GROUPS` und `settingsPage.groups` um `mcp-server` nach `extensions` ergänzen (im Clickdummy hebt die Gliederung noch „Erweiterungen“ hervor); `extension-names.css` an einen geteilten Ort; Katalogdatei `src/shared/i18n/{de,en}/mcp-server.ts` aus `texte.ts`. Für 08: `DiffTable.vue` bricht lange Zeilen nicht um (eine Variante statt `:deep(.text)`); im Diff steht die neue Zeile über der alten, prüfen. Für 09: `InboxConnections.vue` zeigt immer auch „Zugriffe“ und braucht eine Trennung.

# Eigene Einträge in Projektdateien von Agenten

Entschieden im Grilling vom 18. Dezember 2026 (Q9, Q12, Q13, Q17) für den Bereich [MCP-Server](../../.scratch/mcp-server/spec.md). Ergänzt die Zusage in `PRODUCT.md` („Restrained toward Claude Code“). Tickets: [mcp-server/08, 10, 11](../../.scratch/mcp-server/spec.md).

**Ausgangslage.** Minimap ändert bisher nichts an der Konfiguration von Claude Code: keine Hooks, kein Eintrag in `.mcp.json`, kein `settings.json`. Seine eigenen MCP-Server bekommen nur Sessions, die Minimap selbst startet, per `--mcp-config` und `--strict-mcp-config`. Wer einen Agenten außerhalb nutzt, kopiert die Konfiguration von Hand. Mit dem lokalen HTTP-Endpunkt (mcp-server Q1) gibt es einen Eintrag ohne Pfad und ohne Geheimnis, den ein Team im Repository teilen kann. Ihn von Hand zu schreiben ist fehleranfällig, und „im Projekt installierbar“ war ausdrücklich gewünscht.

**Entscheidung.**

- **Nur der eigene Eintrag.** Minimap schreibt in eine Projektdatei eines Agenten (`.mcp.json`, später `.codex/config.toml` und `.gemini/settings.json`) nur Einträge mit seinen eigenen Namen: `minimap-extensions`, `minimap-inbox`. Alles andere in der Datei bleibt Byte für Byte, wie es war.
- **Nur auf Klick, mit Diff.** „Einrichten …“ und „Entfernen …“ in der Gruppe „MCP-Server“ der Einstellungen zeigen erst den Unterschied; geschrieben wird nach Bestätigung. Keine Einrichtung beim Öffnen, beim Start oder durch „Projekt einrichten …“.
- **Nie still überschreiben.** Weicht ein vorhandener Eintrag mit eigenem Namen von dem ab, was Minimap schreiben würde, heißt sein Zustand *abweichend* (Grund `entry-modified`). Minimap zeigt den Diff und fragt. Hat sich die Datei seit dem gezeigten Diff geändert, schreibt Minimap nicht (`file-changed`). Ist sie kein gültiges JSON oder TOML, auch nicht (`file-invalid`).
- **Wieder entfernbar.** „Entfernen …“ löscht nur die eigenen Einträge. Wird `mcpServers` dadurch leer, bleibt es als leeres Objekt stehen; die Datei selbst löscht Minimap nicht.
- **Ohne Pfad und ohne Geheimnis.** Der Eintrag ist nur HTTP und nennt Port, Token und Ordner über Variablen: `http://127.0.0.1:${MINIMAP_MCP_PORT:-47615}/mcp/<server>`, `Authorization: Bearer ${MINIMAP_MCP_TOKEN}`, `X-Minimap-Folder: ${PWD}`. Das Token liegt nur in den Nutzerdaten.
- **Was unberührt bleibt.** Keine Hooks. `settings.json`, `settings.local.json` und alles unter `.claude/` schreibt Minimap nicht. Einträge anderer Server fasst es nicht an. Projekt-Server bestätigt der Nutzer weiterhin in Claude Code selbst. *Nachtrag (ADR 0035):* Ausgenommen sind allein Minimaps eigene Skill-Ordner `.claude/skills/<name>/` und `.agents/skills/<name>/` mit Marker, nach denselben Regeln (nur auf Klick, mit Diff, wieder entfernbar); siehe [ADR 0035](0035-eigene-skill-ordner-fuer-workflows.md).

**Warum.** Ein geteilter, pfadfreier Eintrag macht die Einrichtung für ein Team zu einem Klick, ohne dass Minimap Claude Code umbaut. Der Eintrag ist klein, benannt, sichtbar und rückgängig zu machen; das hält die Zurückhaltung, für die die Zusage stand. Diff und Rückfrage folgen der Regel, nie eine Datei zu überschreiben, die außerhalb geändert wurde.

**Verworfen.**

- **Kein Eintrag, nur Fläche zum Kopieren** (wie bisher bei der Inbox): bleibt für stdio und die Inbox ohne App, löst aber die Einrichtung im Projekt nicht.
- **stdio-Einträge im Projekt:** Sie hielten den Pfad zum Programm, der nur auf einem Rechner stimmt (Q12).
- **Token im Eintrag:** ein Geheimnis im Repository.
- **Einrichtung über `claude mcp add`:** schreibt dieselbe Datei, aber ohne Diff und ohne Zustand *abweichend*, und gilt nur für Claude Code.
- **Automatisch beim Start des Endpunkts einrichten:** ändert Projektdateien ohne Klick.

**Folgen.**

- `PRODUCT.md` nennt die Ausnahme in der Zusage. `docs/erweiterungs-api.md` („kein Eintrag in `.mcp.json`“) wird nach dem Merge von PR #49 ebenso ergänzt (mcp-server/01).
- Die Sperrliste der Erweiterungs-API (erweiterungen Q6: kein Schreiben in `.mcp.json`) gilt weiter für Erweiterungen; die Einrichtung ist ein Weg des Kerns, keiner der API.
- Jede weitere Projektdatei eines Agenten bekommt ein eigenes Ticket nach diesem Muster, mit denselben drei Zuständen *nicht eingerichtet*, *eingerichtet*, *abweichend*.
- Eigene Sessions bleiben bei `--strict-mcp-config` und lesen den Eintrag nicht (Q6).

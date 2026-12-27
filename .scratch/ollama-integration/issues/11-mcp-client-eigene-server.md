---
stage: verify
---
# 11: MCP-Client für selbst eingetragene Server

**What to build:** Einen MCP-Client für Server, die der Nutzer in den Einstellungen einträgt (je Ordner oder für alle, stdio und HTTP), als Quelle im Werkzeugregister.

**Type:** task

**Blocked by:** 09, 10

**Status:** resolved

[Spec](../spec.md) · [ADR 0029](../../../docs/adr/0029-ollama-als-eigener-anbieter.md)

## Abnahmekriterien

- [x] Server werden nur aus Minimaps Einstellungen gelesen, nie aus `.mcp.json` (G12); Starten erst beim ersten Bedarf einer Ollama-Session.
- [x] Jeder Aufruf fragt, „Für diese Session erlauben“ je Werkzeug; `readOnlyHint` zählt nicht (G13).
- [x] Sitzungsfreigabe je Werkzeug: neue Variante `{ kind: 'tool', name }` in `src/shared/sessions/native-grants.ts` (`grantFor` aus `request.tool`, Vergleich über den Namen), nur im Speicher wie die Dateifreigabe (G15); `native-answers.follow` reicht den Namen weiter. Sie gilt für jede Anfrage der Art `tool`, also auch für Minimaps eigene Werkzeuge mit Freigabe aus Ticket 10 (Erweiterungen schreiben, `report_result`, `minimap_send`). Die Karte bietet „Für diese Session erlauben“ dann auch für Werkzeuge an.
- [x] Erteilte Werkzeugfreigaben stehen als Wort mit dem Werkzeugnamen unter dem Eingabefeld (`NativeSessionWords.vue`, Texte de und en); Komponententests.
- [x] Fehler, Abbruch und beendete Server liefern geschlossene Gründe; Tests mit einem Fake-MCP-Server.
- [x] Ein Werkzeug gibt nie mehr Rechte, als die Session schon hat: wirksam ist die Schnittmenge (G28).

## Comments

- 2026-12-19, Orchestrator: auf Wunsch des Nutzers um die Sitzungsfreigabe je Werkzeug ergänzt, auch für die eigenen Werkzeuge aus 10.
- 2026-12-19, Orchestrator: gebaut in Welle 8, Prüfung am Ende. Commits 9e0523dc2, 5286c8a50, e9866ae3f, c5dd35ede, af820c092, 6f328fb63, Merge 39f437f93. Einstellungen `ollamaMcpServers` (alle Ordner) und `ollamaFolderMcpServers` (je Ordner), Client über `@modelcontextprotocol/sdk` (stdio ohne Shell, Streamable HTTP), Werkzeugnamen `<server>__<tool>`, Freigabe `{ kind: 'tool', name }`. Nebenbei behoben: `canGrant` in `native-recovery.ts` ließ Anfragen der Art `tool` (aus 10) nicht zu. Offen: stdio-Server bekommen nur die sichere Umgebung des SDK, unter macOS aus dem Finder fehlt dann womöglich `npx` im `PATH`; fremde Server sind nicht auf den Arbeitsordner begrenzt (G4), nur durch Pflichtfreigabe und Ausschluss im Nur-Lesen-Profil (G28); der volle Typcheck des Renderers lief lokal nicht (Speicher), CI prüft ihn.
- 2026-12-19, Fixer: offener Punkt PATH behoben (5717e4904): stdio-Server bekommen unter macOS und Linux je Start den PATH der Login-Shell (`HostPlatform.shellVariables`, verdrahtet als `mcpClientsOn` in `host-parts.ts`), darüber `env` des Eintrags; ein bloßer Befehl wie `npx` wird in diesem PATH gesucht. Ohne lesbaren PATH bleibt die Vorgabe des SDK, unter Windows ändert sich nichts. Dazu aus dem Standards-Review: `nextCursor` ohne Cast (d54d3f434), `src/main/local-agent` und die Adapter in `docs/architecture.md` (d943571d7).
- 2026-12-19, Orchestrator: CI grün auf d4e48f047 (Lauf 50478208963, https://github.com/MichaelKayos/Minimap/actions/runs/50478208963), nach einem Wiederholungslauf: Beim ersten Versuch scheiterte `jobs/16-minimap-einstellen/leiste-anpassen.e2e.mjs` mit „Fenster laden: ERR_FAILED (-2)“ vor dem Fall, beim zweiten bestand er (Flake, nicht von diesem Branch). Die E2E-Journey `mit-ollama-arbeiten` bestand in CI. `quality:change -- --base origin/main` ohne neuen Befund. Haken gesetzt für 1, 2, 3, 4, 5, 6 von 6. Alle Kriterien erfüllt, in „Nachprüfen“. Hinweis: Fremde Server sind nicht auf den Arbeitsordner begrenzt (G4), nur durch Pflichtfreigabe und Ausschluss im Nur-Lesen-Profil. PATH der Login-Shell nur unter Linux im Test gesehen. Von Hand prüfen: Startdialog und Chat mit einem echten Modell gegen den Clickdummy.
- 2026-12-19, Orchestrator: Nach dem Bau entschieden: Werkzeugfreigabe erlischt, wenn sich der Servereintrag ändert (G35); bekannte Grenzen in G38. Wird nachgebaut.
- 2026-12-19, Writer: G35 gebaut (d4d0683ee): Anfrage und Erlaubnis eines fremden Werkzeugs tragen `serverEntry` (12 Hex aus dem ganzen Eintrag); ein geänderter Eintrag fragt wieder, die neue Erlaubnis ersetzt die alte. Nur lokal geprüft, CI steht aus.
- 2026-12-19, Orchestrator: PR #126 bereit; volle CI grün auf 5e869a7ab (Lauf 50491535187, https://github.com/MichaelKayos/Minimap/actions/runs/50491535187) mit macOS, Windows, Paket und allen E2E-Stufen. Davor Tests unter macOS und Windows auf aufgelöste Ordner umgestellt (9adc4664a); „ERR_FAILED (-2)“ beim Laden des Fensters ist ein Flake, der auch auf Branches ohne Ollama auftritt.
- 2026-12-19, Review: abnehmen — Server nur aus Minimaps Einstellungen, mit Valibot gelesen, Start beim ersten Lauf mit Werkzeugen über argv ohne Shell, `foreign-mcp` immer mit Freigabe, Freigabe je Werkzeug nur im Speicher und an den Eintrag gebunden (G35), Server enden mit Session und App, geschlossene Gründe gegen den Fake getestet.
- 2026-12-19, Nacharbeit: Server je Ordner gelten auch für Worktrees am Ort ab Werk `<Umgebung>.worktrees/<Name>` (1bdbcd3da; ein eigener Ort aus „Workflow konfigurieren“ nicht); fremde Werkzeugnamen bekommen einen Hash des Originals, wenn das Bereinigen oder Kürzen sie ändert, und der Fingerabdruck der Freigabe nennt Eintrag und Werkzeug (8159df4f2); das Formular markiert und nennt das falsche Feld (07eb344b0). Nur lokal geprüft, CI steht aus.
- 2026-12-19, Orchestrator: Nacharbeit aus den Reviews und Merge von main (afba17575) volle CI grün auf ab3885d5c (Lauf 50507357497, macOS, Windows, Paket, alle E2E-Stufen).
- 2026-12-20, Nutzer: geschlossen. PR #126 in main (eb6fa67d6), CI grün. Offen: Fremde Server sind nicht auf den Arbeitsordner begrenzt (G38); der Start mit `npx` aus dem Finder unter macOS wird in 12 geprüft.

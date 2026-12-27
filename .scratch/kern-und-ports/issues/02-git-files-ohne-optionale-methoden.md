# 02: Port `GitFiles` ohne optionale Methoden

**What to build:** Die zehn optionalen Methoden von `GitFiles` werden Pflicht, die Aufrufer verzweigen nicht mehr über `?.`, und Ersatzteile in Tests setzen sie ausdrücklich um.

**Type:** task

**Status:** needs-triage

## Befund

- `src/main/ports/git-files.ts:10-29`: `fileStamp?`, `recoveryFolder?`, `secureFile?`, `bareHead?`, `acquireIndex?`, `realPath?`, `directoryId?`, `mtime?`, `readTextLimited?`, `readTextInside?` sind optional; der einzige Adapter `src/main/adapters/node-files/git-files.ts:90` hat alle.
- Die Aufrufer verzweigen: `src/main/git/panel-commit.ts:61`, `src/main/git/panel-discard.ts:47`, `:84`, `:92`, `src/main/git/panel-delete.ts:29`, `src/main/git/git-bar.ts:213`, `src/main/ipc/routes/git-bar-routes.ts:27-29`.
- `src/main/git/action-resources.ts:23` nimmt ohne `realPath` und `directoryId` still einen anderen Schlüssel für die Sperre der Arbeitskopie. Ein Ersatzteil ohne diese Methoden prüft so einen anderen Weg, als die App geht.
- Ein Port verspricht, was die App braucht (Rezept `docs/howto/port-mit-adapter.md`); optionale Methoden verschieben die Frage „gibt es das?“ in jeden Aufrufer.

## Abnahmekriterien

- [ ] `GitFiles` hat keine optionale Methode mehr; wo eine Methode fachlich fehlen darf, sagt das ein Rückgabewert aus geschlossener Menge, nicht ihr Fehlen.
  - Prüfung: standard · Port ohne `?(` und `?:` an Methoden · manual
- [ ] Kein Aufrufer unter `src/main/` ruft eine Methode von `GitFiles` mit `?.` auf; `action-resources.ts` hat nur noch einen Weg zur Identität eines Ordners.
  - Prüfung: standard · Suche nach `files.<methode>?.(` ohne Treffer · manual
- [ ] Ersatzteile unter `tests/fakes/` und in Tests setzen die Methoden um oder lehnen mit dem Grund ab; die Tests der Git-Leiste und der Git-Aktionen bleiben grün.
  - Prüfung: standard · bestehende Tests unverändert grün · manual
- [ ] Vor Beginn ist der Stand von integrationsreview/22 und integrationsreview/25 geprüft, die `src/main/git/action-resources.ts` ebenfalls ändern.
  - Prüfung: standard · Kommentar mit dem geprüften Stand · manual

## Comments

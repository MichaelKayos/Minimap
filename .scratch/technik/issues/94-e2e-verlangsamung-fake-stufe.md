# 94: E2E: sporadische Verlangsamung in der Fake-Stufe ab Fall 5

**What to build:** Ursache finden und beheben, warum in manchen vollen `npm run test:e2e`-Läufen eine App-Instanz der Fake-Stufe ab Fall 5 („Minimap mit dem Beispielprojekt Nordlicht“) immer langsamer wird, bis Fall 11 („liest alte Tickets, schreibt Spalte, Referenz und Kriterien und erkennt parallele Änderungen“, `tests/e2e/minimap.e2e.mjs:1048`) an der 45-s-Grenze scheitert.

**Type:** bug

**Blocked by:** –

**Status:** needs-triage

Bezug: aufgetreten während der Zusammenführung der Tauri-Bereitschaft ([Plan](../specs/tauri-readiness.md)), erstmals nach dem Merge von Paar 5 (65–72, `af692ec`).

## Beobachtung

- Rot: 2 von 4 vollen Läufen nach Paar 5 (`af692ec` und `0ef16e2`). Vor Paar 5 waren 5 volle Läufe in Folge grün, die Ausgangslage eingeschlossen.
- Die Fake-Stufe allein war 4-mal grün (65–68 allein, 69+70 allein, 2-mal auf `0ef16e2`); ein voller Lauf mit `--trace=on` auf `0ef16e2` war grün.
- Rote Läufe sehen gleich aus: Fall 5 ca. 10–12 s (sonst 0,7 s), Fall 6 42,5 s, Fall 7 12,0 s, Fall 8 13,0 s, Fall 9 27 s, Fall 10 33 s, Fall 11 Zeitüberschreitung (sonst 3,9 s). Mehrere Dauern waren in beiden roten Läufen exakt gleich. Nach dem Neustart der App durch Playwright laufen die übrigen Fälle normal.
- Lokale Artefakte der roten Läufe: `artifacts/e2e/run-iPZrkj`, `artifacts/e2e/run-UA4gUD` (nicht eingecheckt).

## Ausgeschlossen

- Last: der zweite rote Lauf lief ohne parallele Arbeit.
- inotify-Leck: 11–16 Beobachtungen während des Laufs.
- Verdrahtung von `onData` im Unix-PTY-Adapter und im Ausgabe-Bündler.
- Unterschiede im Log bis Fall 5 zwischen rotem und grünem Lauf.

## Verdacht

- Etwas Wettlaufartiges beim Start seit Paar 5: 72 (Beenden-Pipeline), 69/70 (Windows-PTY-Host, Start-Hinweis), 67 (Verlassen-Frage), 63 (spätes Anmelden der Ereignisse).
- Alle langsamen Fälle hängen an Neuladen des Fensters und an Datei- bzw. Sitzungsbeobachtung (Transkripte, `agents.json`, Explorer, Board).
- Zeitgeber um 10 s: `SHOW_ALL_AFTER_MS` in `terminals.ts`, `expect.timeout`, `QUIT_STEP_LIMIT_MS`.
- Die gleichen Dauern sprechen für ein festes Warten (Zeitgeber, Zeitüberschreitung) statt für Last.

## Vorgehen

- Statistisch eingrenzen: Fake-Stufe je ca. 4-mal auf `8a2a9a6` (65–68), `5f30c54` (69+70) und mit 72, mit `--trace=on`, ohne parallele Arbeit.
- Einen roten Lauf mit Trace einfangen und die Zeit in Fall 5 zuordnen.

## Abnahmekriterien

- [ ] Ursache benannt und unter Comments beschrieben.
- [ ] Behoben; 5 volle `npm run test:e2e`-Läufe in Folge grün.
- [ ] `npm run check` grün.

## Comments

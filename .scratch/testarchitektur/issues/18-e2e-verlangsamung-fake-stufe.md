# 18: E2E: sporadische Verlangsamung in der Fake-Stufe ab Fall 5

**Früher:** `testing/20`, davor `technik/94`

**What to build:** Ursache finden und beheben, warum in manchen vollen `npm run test:e2e`-Läufen eine App-Instanz der Fake-Stufe ab Fall 5 („Minimap mit dem Beispielprojekt Nordlicht“) immer langsamer wird, bis Fall 11 („liest alte Tickets, schreibt Spalte, Referenz und Kriterien und erkennt parallele Änderungen“, `tests/e2e/minimap.e2e.mjs:1048`) an der 45-s-Grenze scheitert.

**Type:** bug

**Blocked by:** –

**Status:** needs-triage

Bezug: aufgetreten während der Zusammenführung der Tauri-Bereitschaft ([Plan](../../architecture/specs/tauri-readiness.md)), erstmals nach dem Merge von Paar 5 (65–72, `af692ec`).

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
- [x] Behoben; 5 volle `npm run test:e2e`-Läufe in Folge grün.
- [x] `npm run check` grün.

## Comments
- Diagnose (Koordination, 2026-12-08, auf `23ff495`): 5 volle Läufe (4 grün, 1 rot) und 7 Läufe der Fake-Stufe mit CPU-Messung je Electron-Prozess alle 2 s (6 grün, 1 rot). Beide roten Läufe: ab Fall 54/55 („Datei bearbeiten …“) langsam (4–18 s statt < 1 s, glatte Sekunden), Fall 63 „Datei aufs Terminal ziehen … im Vollbild“ scheitert an `article.has-live` nach 10 s. Der Beginn ist also nicht an Fall 5 gebunden.
- Während der langsamen Phase sind alle Electron-Prozesse untätig (0–2 % CPU). Die App ist nicht überlastet, sie wartet; glatte Sekunden passen zum 1-s-Takt, in dem Playwright nachfragt, wenn die Seite keine Bilder (Frames) liefert.
- Alle 4 roten Läufe des Tages fielen in Zeiten, in denen der Bildschirm gesperrt bzw. aus war (Cinnamon unter X11, `:0`; Bildschirmschoner nach 15 min, Bildschirm aus nach 30 min ohne Eingabe). In zwei Fällen passt der Beginn auf den Moment, in dem der Bildschirm ausging (18:42:00 → 18:42:33; ca. 18:05:35 → ca. 18:06). Nicht jeder Lauf bei ausgeschaltetem Bildschirm war rot. In Zeiten mit Eingaben war kein Lauf rot.
- Vermutung: Kein Fehler der App, sondern die Umgebung. Das Fenster, das offen ist, wenn der Bildschirm ausgeht (oder sich an der Anzeige etwas ändert), bekommt keine Frames mehr; ein neu gestartetes Fenster läuft wieder normal. CI führt E2E nur auf macOS- und Windows-Runnern aus (`electron-e2e.yml`), ohne Bildschirmsperre; dort ist das nicht zu erwarten.
- Noch nicht bewiesen. Gegenprobe: während eines Laufs den Bildschirm ausschalten (`xset dpms force off`) bzw. E2E unter `xvfb-run` laufen lassen.
- Behebung (Koordination, 2026-12-08): `tests/e2e/run.mjs` startet unter Linux jede Stufe unter `xvfb-run -a` (virtuelle Anzeige 2560 × 1600), wenn es installiert ist; `MINIMAP_E2E_DISPLAY=host` nimmt den echten Bildschirm. Ohne `xvfb-run` und unter macOS und Windows wie bisher. Beschrieben in `docs/electron-testing.md`.
- Danach 5 volle `npm run test:e2e`-Läufe in Folge grün (19:15–19:40), je fake 98, real 3, sprache 1, englisch 1. Während des fünften ging der Bildschirmschoner an (19:36); der Bildschirm selbst ging erst danach aus. `npm run check` grün.
- Zur Ursache: gut belegt (Untätigkeit aller Prozesse, glatte Sekunden, nur bei gesperrtem bzw. ausgeschaltetem Bildschirm, zweimal genau beim Ausschalten), aber nicht durch die Gegenprobe `xset dpms force off` bewiesen; die wurde nicht gemacht. Tritt das Muster unter Xvfb wieder auf, ist die Vermutung falsch und das Ticket wieder offen.
- 108 (Review, 2026-12-08): Das Kriterium „Ursache benannt“ ist zurückgenommen. Der Kommentar oben sagt „Noch nicht bewiesen“; ein Häkchen dafür wäre falsch. Der Status war `needs-triage`, und `stage: verify` (der Frontmatter-Block) widersprach ihm; beides entfernt. Der Status bleibt `needs-triage`. Die übrigen Kriterien sind unverändert; die Gegenprobe (`xset dpms force off` während eines Laufs) fehlt weiter.

- 2026-12-12, Welle 0. Die Korrektur mittels Xvfb ist in tests/e2e/run.mjs vorhanden. Die Gegenprobe mit abgeschaltetem Bildschirm erfordert Linux. Die Zeitüberschreitungen auf Windows aus PR 35 sind eigene Befunde, siehe testing/32, testarchitektur/20, kern-und-ports/09, reliability/14, testing/34, infrastructure/16.

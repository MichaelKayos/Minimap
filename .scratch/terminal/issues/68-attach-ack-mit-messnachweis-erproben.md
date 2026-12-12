# 68: Attach-Flusskontrolle bei belegtem Bedarf intern erproben

**What to build:** Nur bei einem durch die Basislinie belegten Problem die Flusskontrolle für Attach intern erproben und gegen die heutige Datenroute messen.

**Type:** task

**Blocked by:** 63, 65, 67, 70, sessions/61

**Status:** needs-info

Priorität P2. [Bestätigter Plan](../../terminal/research/terminal-session-p2-leistung-und-aufmerksamkeit.md).

## Entwurf

Die bisherige Entscheidung aus `terminal/51` gilt ohne Messnachweis weiter. Ein legitimer Pilot ist zunächst aus, nutzt die vorhandene ACK-Logik als Ausgangspunkt und bindet veröffentlichte und verarbeitete Positionen an die aktuelle Verbindung. Shell, Layout, Vorschauen, Statusdarstellung und Benutzeroptionen behalten ihren heutigen Vertrag.

## Abnahmekriterien

- [ ] `terminal/67` identifiziert ein relevantes Lastproblem und dokumentiert die gewählte Vergleichsreihe. Fehlt der Nachweis, bleibt dieser Pilot ohne Umsetzung.
- [ ] Die interne Variante hat definierte PTY- und Fensterbudgets und behandelt alte, doppelte und vorauseilende ACKs. Unter normaler Last bleiben Ausgabe und Bedienung innerhalb des abgenommenen Budgets.
- [ ] Unter Überlast sind Ctrl+C, Close und Quit erreichbar. Ausgabe-Lücken sind technisch erkennbar. Reload, Hostverlust und alte Verbindungen halten keine PTY dauerhaft pausiert. A/B-Vergleich, native PTY-Tests und Rückfall sind dokumentiert.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Für diesen Lauf geparkt. `terminal/67` hat einen Windows-Teillauf dokumentiert. Die dort gemessene Abweichung im Leerlauf ist dem Attach-Ausgabepfad nicht zugeordnet. Damit fehlt der Nachweis für den Pilot.

- 2026-12-11, erneute Entscheidung nach der kontrollierten Windows-x64-Paketreihe in [terminal/67](67-reale-terminalbasis-messen.md): Bei zehn Terminals unter Dauerlast lag das warme Echo-p95 bei 375,8 ms. Ein nachträglicher Ausschnitt mit mindestens 15 % gemessenem Commit-Spielraum ergab noch 320,0 ms. Der größte gemessene Parser-Rückstand war 865 KiB über alle zehn Terminals im Burst. Alle am Erzeuger bestätigten Nutzzeilen sind am Parser belegt. Zur Freigabe des Piloten fehlt die Zuordnung des Latenzverstoßes zu einer mit ACK begrenzbaren Warteschlange pro Verbindung. Der Pilot bleibt geparkt.

- 2026-12-12, Im Nachlauf von terminal/67 blieb die Spitze je Verbindung mit 94.208 UTF-16-Einheiten unter dem vorgeschlagenen Startwert von 100.000. Die Wiederholungen zeigten weder unbeschränktes Wachstum noch einen Rückstand am Phasenende. Die 29 unbestätigten Echos erfordern weitere Messungen zu Sichtbarkeit und Scheduling. Bei diesen Daten ist der Nutzen einer Attach-Bremse weiter unbelegt. Pilot geparkt.

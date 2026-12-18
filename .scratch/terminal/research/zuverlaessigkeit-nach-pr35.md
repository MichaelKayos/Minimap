# Nach PR 35 · Zuverlässigkeit, Leistung und Qualität

Lokale Übergabe vom 13. Dezember 2026. Basis `47ca5910c` auf `origin/main`, geprüfter Code `a72322a1c`, Integrationszweig `codex/reliability-performance-quality`. Die späteren Commits betreffen die Nachweise. Keine Veröffentlichung und kein Merge.

## Prüfstand

| Prüfung | Ergebnis auf Windows x64 |
|---|---|
| `npm run check` als Teil von `check:full` | 773 Dateien, 9.083 Tests bestanden, 36 übersprungen. Typprüfung, Lint, Build und Einstiegsbudget bestanden. Drei Vitest-Worker. |
| `npm run quality:change -- --base 47ca5910c` | Exit 0. Keine blockierenden Befunde. Gemessene Komplexität und CRAP unter den Grenzen. Hinweise betreffen zwei neue PTY-Einstiege, den nur unter Linux laufenden Zusatzfall und die bereits vorhandene Klasse `.ui-icon`. |
| `npm run test:pty` | 58 bestanden, 61 Unix-Fälle übersprungen. Der echte Windows-Helfer bestand alle 50 anwendbaren Konformitätsfälle einschließlich 19 Baumfällen. |
| `npm run test:web` | 14/14 mit Chromium und WebKit. |
| `npm run test:e2e` | 215 Fake-Fälle bestanden, ein Linux-Fall übersprungen. Echte Plattform mit Ersatz-CLI 4/4. Sprachwahl und englische Oberfläche jeweils 1/1. |
| `npm run check:full` | Exit 1 im letzten Schritt. Inhalt und Terminalausgabe im Windows-Paket stimmten. Die App beendete sich nicht innerhalb von 15 Sekunden. Bei der Kontrolle blieb ein Minimap-Prozess. |
| Wiederholung des Paketschritts | `node scripts/package/check-package.mjs` baute das Paket neu, las die Terminalausgabe und endete ohne Restprozesse. Auch der direkte Einzeltest und zwei gleichzeitig gestartete Kopien hatten zuvor bestanden. Der sporadische Zeitverzug ist ungeklärt. |

Die lokalen Protokolle stehen unter `artifacts/waves/`. Für die Übergabe sind `release.log`, `release-audit.log`, `release-combined.log`, `combined-roles.jsonl` und `win-double.log` maßgeblich. Die Prozessaufzeichnung im erfolgreichen Nachlauf endete mit zwei leeren Stichproben. Sie kann den Prozess aus dem fehlgeschlagenen Lauf nicht nachträglich identifizieren.

## Wellen und Review

Astra steht für GPT-6.3 Astra, Sol für GPT-6.2 Sol. Die kleineren Arbeitszweige sind lokal in die Integration eingeflossen. Der verworfene Vorschauversuch liegt nur als lokales Git-Bundle unter `artifacts/waves/preview-rejected.bundle`.

| Welle | Tickets | Modell | Änderung und Beleg |
|---|---|---|---|
| 0 | Triage und Abgleich | Sol, Astra | `fd03f6faa`, `167a4b426`. Bestehende Umsetzung und fehlende Abnahme getrennt. |
| 1 | worktree-management/26 | Astra | `e95339bcf`, `c11938ddd`, `c012db743`, `135c4e346`, `8519a2f97`, `46a3b850a`. Neue Dateien bleiben erhalten, Sessions und Shells werden berücksichtigt, Squash wird vor dem Löschen erneut geprüft. Fünf echte Git-Fälle. |
| 1 | dateien/33 | Astra | `7ea1e5805`. Keine Änderung der Vorschau. Die versuchte Sperre verhinderte die Nachfrage bei Links und belegte den WebRTC-Schutz nicht. |
| 1 | terminal/55, 70, 72, testarchitektur/15, testarchitektur/16 | Astra, Sol | `0eb6745c8`, `a7e904b35`, `a0a9c9603`, `e318c463c`, `eccb046de`. Der Helfer hält gebundene Jobs bis zur Klärung erreichbar. Fehlender Exit-Code bleibt ohne Schreibfreigabe. Unabhängiger Testdienst und echte Prozessbäume geprüft. |
| 2 | user-interface/12 | Astra | `329a97399`, `24c819046`. Gemeinsamer Start für Pane, Seitenleiste und Vollbild. Bei inzwischen geändertem Ziel läuft die Session im Hintergrund weiter. |
| 2 | architecture/48 | Astra | `de096a68a`, `459c481c6`, `35ac03887`, `11a823e2f`, `a4865eb1d`, `4944ebfb5`. Widerrufbare Bildadressen für Vorschau, Canvas und Tickets. Upload bleibt Byte-Anfrage. |
| 2 | terminal/58 | Astra | `c737a18e4`, `ecc9c6d00`. Job-Objekt frisch in Windows-CI bauen, Quelle und Prebuild abgleichen, Paketinhalt prüfen. Lokaler Nachbau getestet, CI ausstehend. |
| 3 | terminal/31 | Sol | `245f135ef`. Unter Linux zeichnen Kacheln im DOM. Echte 20-PTY-Prüfung unter Linux ausstehend. |
| 3 | terminal/19–21, 40, 67, 68, sessions/47, performance/04, performance/05, testarchitektur/51, performance/06, agent-inbox/15 | Koordination und Bestandsaufnahme | `1846ff1a5`, `13d1d33cb`. Messungen und offene Entscheidungen unten. |
| 4 | infrastructure/11, infrastructure/12, infrastructure/17 | Astra, Sol | `d8b8bfcc4`, `e3a73833c`, `be4229d23`, `e4da4793b`, `9281bc68e`, `c219a25d2`, `a010ba8ef`, `a72322a1c`. Getrennte Prozesszuordnung und Fristen. CI ergänzt real, sprache und englisch je System. |
| 4 | testing/16, testing/32, testarchitektur/20, kern-und-ports/09, reliability/14, testing/34, infrastructure/16, testing/35, agent-inbox/13 | Astra, Sol | `bd7a1fd7c`, `7695971e1`, `be3e46693`, `ed4f17cee`, `2f66c8bee`, `ab94b5a7a`, `48313632c`, `76ad328d7`, `f9c174b00`. Die Tests warten auf tatsächliche Bereitschaft. Zwei Neustartfälle haben je 75 s Testfrist. |
| 5 | Übergreifende Prüfung und Politur | Astra, Sol | `c84cb8f0d`, `ddacd2803`, `eb47cf13e`, `df9d1d553`, `352bf877f`, `46a3b850a` sowie die oben aufgeführten Review-Korrekturen. Keine höhere Qualitätsgrenze. |

## Messungen und Grenzen

- [Fünf Startpaare](../../quality/assets/feinschliff/start-vergleich-win-2026-12-13.jsonl) ergaben unter Nebenlast 9.771 ms gegenüber 9.263 ms Median bis zur Benutzbarkeit. Die Einzelwerte überschneiden sich. Die historische Linux-Frage aus performance/05 bleibt offen.
- [Zehn echte Hintergrundsessions](../../quality/assets/feinschliff/terminal-19-windows-2026-12-12.jsonl) blieben über zehn Minuten sichtbar. Hauptprozess 172,1 → 257,5 MiB, Renderer 172,8 → 167,1 MiB. Kein Nachweis eines Lecks. Alle 24 eigenen Test-IDs aus den Messläufen wurden kontrolliert und waren nach dem Stoppen nicht mehr gelistet. Kein Kaltstart durch Abschalten des gemeinsam genutzten Diensts.
- [Lastmatrix](../../quality/assets/feinschliff/terminal-67-windows-2026-12-12.jsonl) und [Fokusprobe](../../quality/assets/feinschliff/terminal-67-fokus-2026-12-12.jsonl) getrennt auswerten. Bei zehn Terminals lagen 50 bestätigte Echos unter Last bei 225,2 ms Median und 335,7 ms p95. Zehn Echos blieben ohne Sichtbarkeitsnachweis innerhalb von 900 ms. Spitzenwert 81.920 UTF-16-Einheiten je Verbindung, alle gemessenen Schreibaufträge am Ende verarbeitet. Keine Freigabe für einen ACK-Pilot.
- Für Linux und macOS fehlen native Messungen. Für terminal/20, 21 und 40 fehlen die vollständige Messgrundlage und die anschließende Entscheidung. Kein neuer Speicherhinweis, kein automatisches Trennen unsichtbarer Sessions, kein anderes Unicode-Modell. Für sessions/47 fehlt der kontrollierte Statusvergleich im fokussierten Fenster. Die verbleibende Inbox-Abnahme erfordert macOS, Screenreader und die offenen Integrationen aus agent-inbox/12 und 13.
- Dateizugriff und Git bleiben gegenüber externen gleichzeitigen Änderungen begrenzt. Git bietet keine atomare Prüfung vor `worktree remove --force`. Das Verwerfen eines unvollständig angelegten Worktrees ist ein eigener Vorgang. Bildadressen sind geheime, zeitlich begrenzte Zugriffsrechte. Der Schema-Handler erhält keine unabhängige Absenderkennung. Ein unbemerkter Austausch bei wiederverwendeter Dateisystem-ID bleibt eine Grenze.
- Die bekannten Lücken in dateien/33 und beim produktiven Autopilot bleiben offen. Die Inbox-Fixture prüft einen freien Hintergrundzugang. Die Abstimmung mit einem produktiven Orchestrator ist eine eigene Aufgabe.
- Bei testarchitektur/56, quality/21–31 und 41–59 sind alte Kriterien, neue Testorte und tatsächliche Abdeckung getrennt zu bewerten. Der Qualitätslauf hat keine blockierenden Befunde ergeben. Er ersetzt weder die historischen Vergleichstests noch die Freigabe zur Kürzung der E2E-Suite. Der Testbestand bleibt erhalten. Siehe testarchitektur/50 und oberflaechen-architektur/11.

## Nächste Abnahme

1. Windows x64 unter ruhiger Last und unter Nebenlast erneut frisch bauen. Beim Beenden Uhrzeit, Prozessart und Zustand der offenen Fenster erfassen. Das Zeitlimit bleibt unverändert.
2. Unter macOS Apple Silicon das Paket bauen und den Starttest sowie den unabhängigen Dienst bei Reload, Close, End Session und Quit prüfen. Unter Linux den ergänzenden Prozessbaum-Smoke und die Rastergröße mit 20 Terminals prüfen.
3. Erst nach Freigabe zur Veröffentlichung die neuen GitHub-Actions-Jobs ausführen. Bis dahin bleiben die CI-Nachweise und Links ausstehend. Tickets in der Prüfspalte einzeln abnehmen.

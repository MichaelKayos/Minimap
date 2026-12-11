# Lastmessung und Nutzerprobe der Agent Inbox

## Messung (§9.3)

Der isolierte Fake-E2E-Lauf legt 100 Chats an. Vor der ersten Publikation liegt ein Bestand von 9.999 Nachrichten vor. Für jede Stichprobe wird eine Nachricht im geöffneten Chat atomar publiziert, ab der zweiten Stichprobe nach Entfernen der vorigen Messnachricht. Der Laststand bei der Publikation beträgt 10.000 Nachrichten. Der Lauf misst ab erfolgreichem Anlegen des atomaren Verweiseintrags bis zum sichtbaren Markdown-Text im Verlauf. Kein Modellaufruf. Der Initialscan steht getrennt als `baselineMs` im Bericht.

20 Einzelwerte, p95 nach Nearest Rank. Das Ziel ist p95 ≤ 1.000 ms. Nach 20 s ohne sichtbare Messnachricht bricht der Lauf mit der Nummer der Stichprobe ab. Ein unvollständiger Lauf enthält Einzelwerte, jedoch keinen p95. Die Kriterien für die reguläre E2E-Stufe bleiben unverändert.

### Windows PowerShell

```powershell
npm run build:e2e
$env:MINIMAP_E2E_INBOX_BENCH = '1'
$env:MINIMAP_E2E_GREP = 'misst Inbox-Dateipublikation'
node tests/e2e/run.mjs --stage=fake
Remove-Item Env:MINIMAP_E2E_INBOX_BENCH,Env:MINIMAP_E2E_GREP
```

### macOS

```sh
npm run build:e2e
MINIMAP_E2E_INBOX_BENCH=1 MINIMAP_E2E_GREP='misst Inbox-Dateipublikation' node tests/e2e/run.mjs --stage=fake
```

`inbox-last.json` steht im ausgegebenen Ordner `artifacts/e2e/run-…/`. Er enthält Plattform, Prozessor, logische Kerne, Dauer des ersten Scans, alle Stichproben und p95. Bericht pro Zielsystem hier nachtragen.

| Plattform | Stichproben | Initialscan | p95 | Stand |
| --- | ---: | ---: | ---: | --- |
| Windows x64, erster Lauf | 0/20 | — | — | Gesamtzeit von 300 s während der Baseline erreicht |
| Windows x64, begrenzt paralleles Lesen | 4/20 | 92.643 ms | — | Fünfte Stichprobe nach 20 s abgebrochen |
| Windows x64, zusätzlich inkrementeller Abgleich | 20/20 | 81.049 ms | 940 ms | Ziel von 1.000 ms im Messlauf erreicht |
| macOS arm64 | — | — | — | Messung offen |

Der abgeschlossene Windows-Lauf vom 11.12.2026 lief mit 22 logischen Kernen (Intel Core Ultra 9 185H), Node 24.20.0 und dem Fake-Electron-Build. Das Erstellen des Bestands dauerte 6.189 ms. Parallel lief die integrierte Repository-Prüfung. Bei der Publikation lagen 100 Chats mit insgesamt 10.000 Nachrichten vor.

Stichproben in Millisekunden: 693, 864, 940, 997, 857, 720, 669, 745, 683, 760, 685, 707, 881, 862, 848, 765, 760, 683, 644, 682. Die vier Stichproben des vorigen Laufs waren 9.912, 11.642, 9.605 und 19.284 ms. Der Initialscan bleibt getrennt von der Publikationslatenz und dauerte im abgeschlossenen Lauf rund 81 s.

## Nutzerprobe (§10)

Eine Person erledigt in der gebauten App die Journeys A–G ohne vorbereitende Erklärung. Beobachtet werden die Zeit bis zur offenen Entscheidung, ob die Rolle des zuständigen Agenten erkennbar ist, ob der Unterschied zwischen *wartet*, *in Arbeit* und *gescheitert* verstanden wird und ob die Person vor dem Absenden einer Runde die Zahl der Aktivierungen einschätzen kann. Bei Journey G werden der offene Zustand und die Rückkehr zum selben Autopilot-Lauf beobachtet. Testergebnisse und Beobachtungen getrennt protokollieren.

Die menschliche Nutzerprobe und ein Lauf mit NVDA beziehungsweise VoiceOver sind offen. Die automatisierten Bedienproben prüfen Fokus, Tastatur und zugängliche Namen.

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
| Windows x64 | — | — | — | Messung offen |
| macOS arm64 | — | — | — | Messung offen |

## Nutzerprobe (§10)

Eine Person erledigt in der gebauten App die Journeys A–G ohne vorbereitende Erklärung. Beobachtet werden die Zeit bis zur offenen Entscheidung, ob die Rolle des zuständigen Agenten erkennbar ist, ob der Unterschied zwischen *wartet*, *in Arbeit* und *gescheitert* verstanden wird und ob die Person vor dem Absenden einer Runde die Zahl der Aktivierungen einschätzen kann. Bei Journey G werden der offene Zustand und die Rückkehr zum selben Autopilot-Lauf beobachtet. Testergebnisse und Beobachtungen getrennt protokollieren.

Die menschliche Nutzerprobe und ein Lauf mit NVDA beziehungsweise VoiceOver sind offen. Die automatisierten Bedienproben prüfen Fokus, Tastatur und zugängliche Namen.

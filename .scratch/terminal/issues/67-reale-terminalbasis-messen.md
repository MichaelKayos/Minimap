# 67: Terminalleistung in kontrollierten und echten Läufen messen

**What to build:** Eine reproduzierbare Basislinie misst Eingabe, Ausgabe und Speicher bei kontrollierter Last sowie echter Claude-Arbeit auf den Zielplattformen.

**Type:** research

**Status:** needs-triage

Priorität P2. [Bestätigter Plan](../../terminal/research/terminal-session-p2-leistung-und-aufmerksamkeit.md).

## Entwurf

Den historischen Linux-Versuch aus `terminal/51`, kontrollierte Last im App-Pfad und echte Claude-Arbeit getrennt ausweisen. Vorhandene Scripts, Fake-E2E-Flood und Diagnosepfade nutzen. Hardware, OS, Paket, CLI, Renderer und Profil festhalten. Ergebnis ist eine Entscheidungsvorlage für `terminal/68`.

## Abnahmekriterien

- [ ] Für 1, 5 und 10 Terminals sind Leerlauf, Burst und kontrollierte Dauerlast belegt. Windows x64, macOS Apple Silicon und ein Linux-Smoke sind getrennt ausgewiesen.
- [ ] Angebotener Durchsatz, verarbeitete Ausgabe, Backlog und Speicher werden neben Tastendruck bis sichtbarem Echo getrennt gemessen. Median und p95 erfassen. p99 mit ausgewiesener Stichprobe, sofern ausreichend Daten vorliegen.
- [ ] Die Auswertung nennt beobachteten Verlust, eine Latenz- oder Speicherabweichung oder das Einhalten des vereinbarten Budgets. Sie hält ausdrücklich fest, ob ein interner ACK-Pilot gerechtfertigt ist.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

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

- 2026-12-11, Teilbefund als eigener Messstrang auf Basis `10cf78cf` (Produktcode unverändert in `03a2dd46`), Windows 11 Pro x64 10.0.26300, Core Ultra 9 185H, Testbau mit Electron und parallelen Entwicklungsprüfungen. Fake-Electron, drei Sessions mit je 5 MiB: Ende in allen drei Puffern sichtbar, 4,359 s, IPC-Echo Median 43 ms, Maximum 154 ms, Main-Event-Loop p99 25 ms. Der Fall misst keine vollständige Ausgabebilanz. Reale ConPTY-Strecke mit nachgebautem Claude-Code-Echo: Taste bis gemaltes Zeichen bei Leerlauf Median 63,2 ms/p95 245,1 ms, mit separater Shell-Flut 43,8/134,5 ms (je n=80, kein p99). Der Shell-Messpunkt fand das aktive Terminal nicht und ist verworfen. Die Folge wurde nach 15 s von der Testhülle beendet. Ein einzelner Level und zwei Wiederholungen mit Nebenlast reichen nicht zur Ursachen-Zuordnung. Kein belegter Attach-Rückstau. Gepaarte Windows- und macOS-Paketprofile mit 1/5/10 Terminals, echte Claude-Arbeit, Speicher-/Rückstandsmetriken und Linux-Smoke bleiben offen.

- 2026-12-11, ergänzender Windows-Teillauf der integrierten Shell. Fake Electron mit ConPTY, 15 s Dauerstrom, Echo p95 82 ms bei 48 Antworten. Beobachteter Renderer-Arbeitssatz 148,3 bis 206,2 MiB; Ctrl+C bis zum Ende der Flut 71 ms. Dieser Fall misst die bestehende Shell-Bremse. Er begründet keinen Attach-ACK-Pilot.

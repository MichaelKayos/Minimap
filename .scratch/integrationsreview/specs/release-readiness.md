# Freigabeentscheidung · NO-GO

**PR 34 am Stand 228513c5b nicht in main übernehmen.** Die unabhängigen Proben zeigen zwei gleichzeitig gestartete lokale Workflow-Aufrufe, einen verlorenen lokalen Abschluss, einen Start trotz fehlgeschlagener Ticketübernahme und einen nicht mehr gespeicherten Studio-Kommentar. Keiner dieser vier Befunde hängt von einer Interpretation der CI-Laufzeiten ab. Die gesperrte Terminalübergabe zeigt zusätzlich, dass die App-Zusammenstellung stärker getestet werden muss.

## Kleinster vertretbarer Umfang

A und B im [Verbesserungsplan](verbesserungsplan.md) beheben die Fehler oder begrenzen die betroffene Funktion vor der ersten Wirkung nachweisbar. Ein nicht unterstütztes Ziel ausdrücklich sperren ist für diesen Merge vertretbar. Ein Verlust von Änderungen oder unbemerkte Doppelarbeit sind es nicht. C belegt Wiederanlauf, Git-Ziel und Prüfbarkeit. D und E können nach dem Merge erfolgen. Funktionsumfang und Paketfreigabe getrennt entscheiden.

| Plattform | Vorliegender Beleg | Noch offen |
|---|---|---|
| Windows x64 | Lokaler Electron-Prüfbau, synthetische Sessions, Gäste, Browser, gezielte Unit-Tests, Paketjob erfolgreich. Frühere begrenzte Kontoproben in [native-agent-sessions/13](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/native-agent-sessions/issues/13-codex-paketabnahme.md) und [native-agent-sessions/15](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/native-agent-sessions/issues/15-claude-code-abo-qualifizieren.md). | CI-Helfer, zweiter automatischer Start und Migration unter Last. Installiertes integriertes Paket, Update und Rückkehr, NVDA, Mehrfenster, echte Anmeldung und Kontoverlust offen. Direkter Codex bleibt experimentell. |
| macOS arm64 | CI Electron 1/3 und weitere Stufen bestanden. Keine eigene macOS-Laufzeit. | 2/3 und 3/3 rot, Node-24-Heap. Gepackte Retinadarstellung, Bildschirmwechsel, VoiceOver, Cmd-Kürzel, Gastfokus, PTY-Ende, Konto und Update nachweisen. Windows-Ergebnisse nicht übertragen. |
| Linux x64 | Paketjob bestanden, experimenteller Status. | Kein eigener Lauf. Shellerkennung, Dateirechte, Fokus, Isolation, Gastdarstellung, Clipboard und Absturzwiederkehr nachweisen. 20-PTY-Fall lokal übersprungen. Keine Ausweitung nativer Anbieter ohne Nachweis. |

**CI-Schnappschuss am 13. Dezember 2026 gegen 22:28 MEZ.** Sechs Jobs fehlgeschlagen, sechs erfolgreich, einer übersprungen. Vier Ergebnisse standen noch aus, darunter macOS-Paket, macOS-Typ-/Unit-Prüfung sowie die Qualitätsläufe auf Windows und macOS Node 26. [Electron](https://github.com/MichaelKayos/Minimap/actions/runs/49164095327) und [Qualität](https://github.com/MichaelKayos/Minimap/actions/runs/49164095287) sind veränderlich. Keine Aussage über deren späteres Endergebnis. Die Mindestentscheidung steht bereits fest.

## Abnahme vor dem Merge

- [ ] IR-01 bis 04 mit den Eingaben der [Proben A–D](pruefprotokoll.md) wiederholen. Keine parallele Wirkung, kein still verlorener Text, keine unbestätigte Ticketkopie.
- [ ] IR-05 bis 09 mit echten Registrierungen und Ersatzanbietern prüfen. Beide Startreihenfolgen, zwei Fenster, fremde Änderung und Kontowechsel einschließen. Nutzertext wiederherstellbar, alte Rechte ungültig.
- [ ] IR-10, 15 und 16 sowie [R-01 bis R-03](zuverlaessigkeit-und-sicherheit.md) geklärt. Keine zweite schreibende Quelle vor bestätigtem Ende. Nur der bestätigte Git-Baum wird committet.
- [ ] Windows-Migrationsfall [agent-providers/09](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/agent-providers/issues/09-migration.md) unter Last sowie [terminal/70](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/terminal/issues/70-schreiber-erst-nach-exit-freigeben.md) einschließlich Helferabsturz nachgewiesen. Alle fehlgeschlagenen Abschnitte im Gesamtlauf ohne reduzierte Erwartungen bestehen.
- [ ] Kandidat mit aktuellem main nachprüfen. Files-Kopf und Suche, Markdown-Kürzel und beide Sprachkataloge, Ticketstatus und Sidebar berücksichtigen. npm run check und quality:change gegen die tatsächliche Basis sowie betroffene Electron- und Webtests wiederholen. Kein erhöhtes Einstiegsbudget.
- [ ] Nicht angeschlossene Agenten- und Inbox-Wege, unbestätigte Plattformen und externe Studio-Quellen bleiben wirksam gesperrt oder als manuell ausgewiesen. [always-on-agents/17](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/always-on-agents/issues/17-gemergter-worktree-im-autopilot.md) vor unbeaufsichtigter Vergabe in bereits gemergten Worktrees entscheiden.
- [ ] Unabhängige Nachprüfung der geänderten Grenzen. Neues Urteil zum exakten Kandidaten festhalten. Keine automatische Schließung oder Ausführung aus diesem Review.

## Zusätzlich vor Veröffentlichung

- [ ] [design-studio/22](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/design-studio/issues/22-sicherheits-und-plattform-gate.md) und [design-studio/19](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/design-studio/issues/19-reanchoring.md) je freigegebener Fähigkeit erfüllen oder die Fähigkeit begrenzen. Externes HTTPS bleibt aus.
- [ ] Sauberes Profil und Upgrade-Kopie je Betriebssystem prüfen. Fehler beim Sichern, unbekannte Version, Rücksicherung und Wiederöffnen ohne stillen Versand abnehmen. SQLite bleibt gemäß docs/howto/session-migration.md eine isolierte Qualifikation.
- [ ] Freigegebene Anbieter mit autorisierten separaten Testkonten im Paket prüfen. Kontotyp, Ablehnung, Ablauf, Modell, Abrechnung und Widerruf festhalten. Kein stiller Wechsel des Abrechnungswegs.
- [ ] Tastatur und Screenreader, 125/150/200 %, reduzierte Bewegung, Monitorwechsel, Langzeitausgabe und Abbau auf Zielgeräten abnehmen.

M15–M17 bleiben auch nach Erstellung dieses Berichts angehalten. Die Entscheidung über Umfang und Reihenfolge erfolgt gemeinsam.

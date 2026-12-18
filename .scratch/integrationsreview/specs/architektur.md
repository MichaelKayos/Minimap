# Architektur und Zuständigkeiten

**Der gemeinsame Kern trägt. Die Lücken entstehen an seinen Aufrufern.** Ein Umbau nach Featureordnern würde weder die fehlende Session in der Warteschlange noch den fehlenden Endnachweis beheben. Der produktive Aufbau in src/main/app/compose.ts ist die wichtigste Testgrenze.

| Bereich | Eigentümer und Grenze | Was die Zusammenführung zeigt |
|---|---|---|
| Anwendung | Vue und Pinia → Preload → typisierte Verträge unter src/shared/contract → IPC-Routen → Dienste, Ports und Adapter | ADR 0014 und 0015. Ein erfolgreicher Webtest deckt die Transportattrappe ab. Richtlinien, Lebensdauer und Dateisystem brauchen Tests ab compose. |
| Anbieter | providers, app/provider-registry.ts und native-lifecycle.ts | ADR 0019 und 0020. Hintergrundjob, direkte PTY und nativer Auftrag haben unterschiedliche Identitäten. Einheitliche Angebote sind sinnvoll. Das Chatmodul darf nicht für alle Zielarten entscheiden. |
| Arbeit | sessions/native-sessions.ts, native-conversation.ts, native-writer.ts, git/native-folders.ts | Thread, Ordner, laufender Prozess und gespeicherter Stand erfordern jeweils eigene Nachweise. Eine Prüfung der Session-ID schützt kein Ticket in einer anderen Kopie. |
| Oberfläche | stores/sessions.ts, native-chat, markdown-handoff und browser-tabs | Eine gemeinsame Anzeige kann zwei getrennte Hauptprozesslisten verbergen. Nur das Erzeugen eines Entwurfs gehört der Ansicht. Ein Nutzertext, den ein Neustart erhalten soll, benötigt einen gesicherten Stand. |
| Browser | app/browser-sources.ts:38–54, browser/preview-guests.ts:99–130, compose.ts:141,295 | Gemeinsamer Host, Quellenprüfung und Gastlebensdauer. Studio hält Prototyp, Notiz, Journal. Chat hält kurzlebigen Prüftab und gewählte Belege. Die Trennung verhindert unerwartete Veröffentlichung. |
| Dokumente | Dateien im Projekt, Review-Basis, Git-HEAD, lokale Entwürfe | ADR 0020 zum Markdown-Vergleich. Einen ursprünglichen Textanker, eine Revision und den aktuellen Dateiinhalt gesondert vergleichen. |
| Automatik | autopilot/watcher.ts, workflows/monitor, sessions/native-automations.ts und Inbox-Koordinator | Drei Auslöser mit unterschiedlichen Gültigkeitsbereichen. Gemeinsam nötig sind Herkunft, Besitzer, Ziel, freigegebene Wirkung, letzter sicherer Stand und Rückkehr. [workflows/24](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/workflows/issues/24-autopilot-auf-gemeinsamen-ablauf-abbilden.md) statt einer zusätzlichen Engine. |

## Standards

1. **Dokumentierte Abweichung.** AGENTS und docs/architecture.md fordern geprüfte Fremddaten. browser-guest.ts:274 verspricht per as Promise<T> einen Antworttyp. guest-inspect.ts:46–55 verwendet nodeIds ohne Formprüfung. IR-14 prüft die tatsächlichen Rückgaben am Adapter. Keine Behauptung einer ausnutzbaren Schwachstelle.
2. **Ermessensbefund, verstreute Änderung.** Die Bedingung use.kind === 'native' in provider-registry.ts:33 trifft auch input.kind aus native-handoff.ts:77. Die Zielart erhält ihre eigene Autorisierung über die vorhandene Richtlinie. IR-08.
3. **Ermessensbefund, doppelte Belegungslogik.** app/native-lifecycle.ts:107 und git/worktree-holds.ts:54,72 betrachten unterschiedliche Mengen. Gewöhnliche Shells dürfen andere Regeln haben. Eine gemeinsame Auskunft über aktive Agenten-PTYs genügt für IR-06.

## Spec

1. Studio N9 fordert die bevorzugte Session-Art. Native und direkte Ziele verlassen den Start vor expectStart. IR-09. Eine zweite Browserimplementierung wurde nicht gefunden.
2. Studio Q18 verspricht einen offenen Kommentar-Entwurf. Das Schließen seines Tabs entzieht ihm den gespeicherten Bezug. IR-04. Der freiwillige Moduswechsel verwirft zusätzlich die Auswahl entgegen dem Konzept Zeile 123, IR-17.
3. [native-agent-sessions/18](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/native-agent-sessions/issues/18-gespraech.md) fordert lokale Wiederherstellung. Der Schutz der flüchtigen Review-Prüfung verhindert zugleich die Speicherung eigener Ergänzungen, IR-05. [dateien/90](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/dateien/issues/90-markdown-native-sessions.md) verspricht den Schutz vorhandener Inhalte, aber keine ausdrückliche Wiederherstellung dieses Sonderfalls.
4. [design-studio/17](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/design-studio/issues/17-auftrag-und-zustellung.md) und [design-studio/19](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/design-studio/issues/19-reanchoring.md) enthalten offene Kriterien zu Belegen und Sicherheitsrand. Der Bestand unterstützt die vorgesehenen Grenzen für temporäre Chatbelege. Kein Beleg für unbeauftragte Erweiterung durch einen konkurrierenden Browser.

Drei Standardsbefunde mit der stärksten Nutzerfolge bei der Terminalübergabe und vier Spezifikationsgruppen mit dem größten Verlustpotenzial beim Kommentar. Die beiden Achsen sind eigenständig, Überschneidungen im Register nur einmal gezählt.

## Tragfähige Reihenfolge

Zuerst die konkreten Übergänge mit real verdrahteten Diensten und austauschbaren Ports prüfen. Anschließend die passenden vorhandenen Entscheidungen wiederverwenden. Vor einer Persistenzmigration den alten Stand lesbar halten, widersprüchliche Revisionen gesondert behandeln und bei unbekannter Version keine Rückschreibung zulassen. Die [SQLite-Versuche](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/agent-providers/research/README.md) belegen keine vollständige Migration aller Sessiondaten. IR-02 erfordert keine neue Datenbank. Die mehrfach vergebenen ADR-Nummern im Text mit Titel referenzieren. Keine Umnummerierung für diesen Merge.

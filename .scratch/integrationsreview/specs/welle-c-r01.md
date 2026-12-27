# Welle C · R-01 · Codex nach Verbindungsverlust

14. Dezember 2026 · [Ausgangsrisiko](zuverlaessigkeit-und-sicherheit.md) · [Prüfauftrag](stabilisierung-plan.md) · Ausgangsstand `ec7f59c3c`

## Ursache und Gegenprobe

Der RPC-Abbau verwarf Anfragen sofort. Gleichzeitig räumte der Adapter den Eintrag aus der Sessionliste, obwohl `child.kill()` nur die Beendigung anfordert. Beim Wechsel des Zugangstokens konnte der Ersatzprozess ebenfalls zu früh beginnen. Beim Fortsetzen genügte die Thread-ID zusammen mit Ordner, Anbieter und Sandbox. Die Antwort belegte keinen freien Lauf.

Sieben neue Fälle scheiterten vor der Korrektur. Derselbe Besitzer bekam beim gehaltenen Prozess bereits `phase: free` statt `busy`, der Tokenwechsel startete den zweiten Server und fünf unsichere Zustände des Anbieters waren zugelassen.

## Geänderte Grenze

- `process.ts`, `rpc.ts`, `provider.ts` und `runtime.ts` trennen den sofort gemeldeten Kanalverlust vom Ende des lokalen Prozesses. Das Signal, Fehler im Rohr und Zeitablauf genügen nicht. Solange die Beendigung aussteht, bleibt die Session im Register. Eine Rückfrage zum Beenden und der Wechsel des Zugangs warten begrenzt. Ein Zeitlimit gibt den Thread nicht frei.
- Nach einem Absturz kennt das neue Register den alten Prozess nicht. Der Adapter legt daher vor `thread/resume` und vor der Nutzung eines neuen Threads im isolierten Minimap-Profil des Kontos einen Eintrag in `minimap-writers/<SHA-256 der Thread-ID>/` an. Der leere Eintrag trägt PID und Zufallskennung. Jeder Versuch meldet sich vor der Prüfung anderer Einträge an. Ein belegtes Ende entfernt den eigenen Eintrag. Frühere Einträge werden nur beim Nachweis eines nicht mehr vorhandenen Prozesses verworfen. Ein Zugriffsfehler, eine wiederverwendete PID oder ein fremdes Format sperren vorsorglich.
- Vor der nächsten Eingabe verlangt die Fortsetzung zusätzlich eine bestätigte Antwort für denselben Thread mit Status `idle` und abgeschlossenen, unterbrochenen oder gescheiterten Turns. `notLoaded`, laufende Turns und unbekannte Zustände reichen nicht aus. Ein alter Auftrag wird niemals automatisch erneut gesendet. Die bisherigen Konto-, Anbieter-, Ordner- und Sandboxprüfungen gelten weiter.

## Nachweise und Grenzen

Gezielter Windows-Lauf mit zwei Vitest-Workern unter Node 24.20.0. 153 Tests bestanden, zwei gesondert aktivierbare lokale Codex-Tests blieben ausgeschaltet. Die Tests unter `tests/unit/main/adapters/codex/ownership.test.ts` und `tests/unit/main/app/codex-ownership.test.ts` halten die Beendigung zurück, wechseln den Beobachter, lesen den Verlauf über eine neu aufgebaute Registry, ordnen verspätete Ereignisse zu und prüfen die Sperre in einem temporären Profil mit einem echten lokalen Node-Kindprozess. `process.test.ts` simuliert Rohrfehler, verweigertes Stoppsignal und späteres Exit. Die Tests in `tests/unit/main/ipc/routes/native-writers.test.ts` betreffen die Arbeitskopie bis zur Freigabe. Die Typprüfung für den Hauptprozess und ESLint der betroffenen Dateien bestanden.

Keine echten Konten, Modelle oder produktiven Verläufe. Der Nachweis erfasst den lokalen App-Server im selben Profil. Für Versionen ohne belegbaren Laufzustand bleibt die Fortsetzung gesperrt. Die getrennte Paket- und Freigabeprüfung bleibt offen.

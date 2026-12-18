# Composer: aktueller Stand

Clickdummy auf der Clickdummy-Werkbank für [composer/04](../../issues/04-clickdummy-aktueller-stand.md). Er zeigt den Composer so, wie er heute gebaut ist: Eingabe und Antwortverlauf einer Agenten-Session und den Chat der Inbox. Nichts ist nachgebaut, kein CSS kopiert.

## Öffnen

- Mit Neuladen: `npm run clickdummy -- composer/aktueller-stand`, dann die Adresse aus der Ausgabe (Port 5175 oder der nächste freie). Beim ersten Start optimiert Vite Abhängigkeiten und lädt die Seite einmal neu; danach braucht jedes Neuladen (auch das Umschalten eines Randfalls) einige Sekunden, bis die Session erscheint.
- Ohne Server: `npm run clickdummy:build -- composer/aktueller-stand` schreibt `dist/clickdummy.html`, das über `file:///…/dist/clickdummy.html#antwort` öffnet.

## Was echt ist

- **Agenten-Session:** [NativeChat.vue](../../../../src/renderer/src/components/sessions/NativeChat.vue) mit Kopf, Verlauf ([NativeTranscript.vue](../../../../src/renderer/src/components/sessions/NativeTranscript.vue)), Rückfrage- und Freigabekarten, Warteschlange und [NativeComposer.vue](../../../../src/renderer/src/components/sessions/NativeComposer.vue) samt Optionen, Bezügen und Auswahl für `@` und `/`.
- **Inbox:** [InboxView.vue](../../../../src/renderer/src/components/agent-inbox/InboxView.vue) mit gewähltem Chat, [InboxReadingPane.vue](../../../../src/renderer/src/components/agent-inbox/InboxReadingPane.vue) und [InboxComposer.vue](../../../../src/renderer/src/components/agent-inbox/InboxComposer.vue).
- Texte, Stile, Stores und Verträge der App; der falsche Transport aus `tests/web/`.

## Was erfunden ist

- Das Projekt „Nordlicht“, seine Dateien, Fragen und Antworten ([inhalte.ts](inhalte.ts)). Anbieter ist „Claude Code“ ohne echte Laufzeit.
- Jeder Zustand ist eine eigene Session in [native-daten.ts](native-daten.ts). Senden spielt eine gestreamte Antwort ab, eine beantwortete Rückfrage oder Freigabe setzt den Lauf fort, Unterbrechen beendet ihn. Im Zustand „läuft“ streamt die Antwort nach dem Öffnen weiter.
- Die Inbox ([inbox-daten.ts](inbox-daten.ts)) hat einen Chat mit den Agenten `architekt` und `tester`. Nach dem Senden antwortet `architekt` nach etwa einer Sekunde.
- Der Rand bei „Schmal“ ist nur die Breite der Seitenleiste; die App zeigt die Session dort im eigenen Feld.

## Zustände und Hash-Links

Vorgabe ohne Hash: `#antwort`, macOS, Deutsch.

| Hash | Was |
|---|---|
| `#antwort` | Session frei, Verlauf mit Antworten, Werkzeugzeilen und Codeblock |
| `#laeuft` | Session läuft: Befehl läuft, Antwort streamt weiter |
| `#rueckfrage` | Session braucht dich: Rückfrage mit Auswahl |
| `#freigabe` | Session braucht dich: Freigabe eines Befehls im Profil „Erst fragen“ |
| `#warteschlange` | Session läuft, zwei Nachrichten in der Warteschlange |
| `#entwurf` | Entwurf mit Datei- und Zeilenbezügen und Antwortbezug |
| `#leer` | neue Session ohne Verlauf |
| `#beendet` | beendete Session mit „Fortsetzen“ |
| `#inbox` | Inbox: Chat mit zwei Agenten, Eingabe darunter |
| `&seitenleiste` | schmal wie die Seitenleiste (380 px) |
| `&lange-namen` | lange Dateinamen in Bezügen und Werkzeugzeilen |
| `&ohne-skills` | der Anbieter bestätigt keine Skills |
| `&last` | 16 Läufe im Verlauf, 10 Nachrichten in der Warteschlange, 12 Dateibezüge im Entwurf, 33 Nachrichten in der Inbox |
| `&panel` | öffnet das Panel „Prototyp“ |

Zum Durchklicken: In `#antwort` eine Nachricht schreiben und mit Enter senden. In `#rueckfrage` eine Wahl treffen und „Antworten“. In `#freigabe` „Einmal erlauben“. In `#laeuft` oder nach dem Senden „Unterbrechen“ (das Quadrat neben Senden). In `#warteschlange` Nachrichten verschieben, bearbeiten, entfernen. In `#beendet` „Fortsetzen“. Im Composer `@` für Dateien und `/` am Anfang für Skills tippen. In `#inbox` eine Nachricht an `architekt` schreiben und mit Cmd+Enter senden.

## Grenzen

- Der Knopf **Prototyp** (gestrichelt, nicht Teil der App) deckt im Inbox-Chat den Knopf „Senden“ teilweise zu (user-interface/19).
- „Änderungen“ im Sessionkopf öffnet ein leeres Feld; Git, Team und die Liste der Anweisungen und Erweiterungen antworten leer oder „nicht verfügbar“. Sie gehören nicht zum Composer.

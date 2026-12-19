# Clickdummy: Ollama im Startdialog und im Chat

Ticket [03](../../issues/03-clickdummy-anbieter-und-freigaben.md), Entscheidungen G1 bis G26 in der [Spec](../../spec.md).

- Mit Neuladen: `npm run clickdummy -- ollama-integration/ollama`
- Als Datei: `npm run clickdummy:build -- ollama-integration/ollama`, dann `dist/clickdummy.html` öffnen

## Durchklicken

Das Panel „Prototyp“ (unten rechts) wählt die Szene. Die fünf Zustände „Neue Session: …“ zeigen den Dialog mit Ollama, „Chat mit Freigabe“ die Session. Im Chat wartet eine Dateiänderung: „Einmal erlauben“, „Für diese Session erlauben“ oder „Ablehnen“. „Starten“ im Dialog öffnet den Chat.

| Hash | Was |
| --- | --- |
| `#start` | Dialog, Ollama bereit, drei Modelle |
| `#start&last` | Dialog mit vielen Modellen und langen Namen |
| `#ohne-werkzeuge` | nur ein Modell ohne Werkzeuge, mit `ollama pull` |
| `#keine-modelle` | Ollama läuft, keine Modelle |
| `#laeuft-nicht` | Server läuft nicht, mit `ollama serve` |
| `#nicht-installiert` | keine Installation |
| `#chat` | Chat mit offener Freigabe |
| `#chat&nur-chat` | Chat mit „Nur Chat“ in der Zeile unter dem Eingabefeld |
| `#chat&absturz` | Lauf bricht ab, Session beendet |
| `#chat&kontext-voll` | Lauf bricht ab, Kontext fast voll |

## Echt und erfunden

- **Echt:** Dialograhmen, Anbieterwahl (`SessionTargetChoice`), Knöpfe (`NewSessionActions`), der ganze native Chat (`NativeChat`) mit Freigabekarte, Diff-Vorschau, Kontextanzeige und Statuswörtern.
- **Neu (Entwürfe):** `OllamaStartOptions.vue` (Zustand, Befehl zum Kopieren, Modell mit Fähigkeit, „Denken“), `SessionAllow.vue` (Knopf „Für diese Session erlauben“), `OllamaSessionWords.vue` (Erlaubnis, Tokens, „lokal“, „Nur Chat“). Neue Texte in `texte.ts`, Modelle in `modelle.ts`.
- **Erfunden:** Gespräch und Tokens; der Pfad `/Users/lea/code/minimap`.

## Abweichungen zur App

- Der Anbieter heißt „ollama“ statt „Ollama“: Den Namen liefert `providerName` aus der App, die Ollama noch nicht kennt (Ticket 04).
- Die beiden Entwürfe im Chat hängen sich per Teleport in die echte Karte und das echte Eingabefeld. Beim Bau steht der Knopf in `NativeDecision.vue`, die Zeile in `NativeComposer.vue`.
- Nach „Für diese Session erlauben“ steht im Verlauf noch „Einmal erlaubt“ und in der Karte „Diese Entscheidung gilt nur für die angezeigte Aktion.“; beides passt der Bau an (Ticket 07).
- Absturz und „Kontext voll“ zeigen das allgemeine „Auftrag fehlgeschlagen“. Die eigenen Gründe („Ollama abgestürzt (vermutlich zu wenig Speicher)“, „Kontext voll“) brauchen neue Gründe in der App (Ticket 06).
- Im echten Dialog stehen noch Ordner, Vorlage und Ticket; sie ändern sich für Ollama nicht und fehlen hier.

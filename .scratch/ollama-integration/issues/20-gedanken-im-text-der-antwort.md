---
stage: verify
---

# 20: Gedanken eines Modells, das immer denkt, stehen in der Antwort

**What to build:** Bei einem Modell, das Denken nicht abschalten kann, landen die Gedanken als Denkschritte im Chat statt im Text der Antwort, und sie bleiben nicht im Verlauf.

**Type:** bug

**Blocked by:** nichts

**Status:** ready-for-agent

[Spec](../spec.md) (G20) · Gefunden in der Probe von [agent-inbox/61](../../agent-inbox/issues/61-ollama-als-anbieter-der-inbox.md)

## Ursache

Minimap schickt ohne Schalter „Denken“ `think: false`. Modelle wie `qwen3:4b` kennen kein Aus: Ihre Vorlage öffnet den Denkblock immer. Ollama trennt die Gedanken mit `false` dann nicht mehr ab; sie kommen als Text, bis `</think>`. Minimap zeigte sie als Antwort, behielt sie im Verlauf und füllte damit das Fenster (`too-large`, obwohl die Arbeit getan war). Ollama sagt es in `/api/show`: `thinking.values` nennt nur `true`. Minimap las das Feld nicht.

## Abnahmekriterien

- [x] Nennt `thinking.values` kein `false`, geht `think: true` mit, im Chat wie in der Inbox, auch ohne Schalter.
- [x] Für ein solches Modell gibt es keinen Schalter „Denken“, im Startdialog, im Chat und am Telefon.
- [x] Fehlt das Feld (ältere Server) oder ist es unlesbar, bleibt alles wie vorher.
- [x] Die erzwungene Form der Entscheidung (`format`) bleibt ohne Denken.

## Comments

2026-12-25, gebaut. `OllamaModel.thinksAlways` aus `parseShow`; `run.ts` entscheidet an einer Stelle für Chat und Inbox. Aufzeichnung: `fixtures/ollama/show-qwen3_4b.json`.

Mit echtem Ollama 0.40.25 und `qwen3:4b` geprüft (Adapter der Inbox, echte Werkzeuge, je ein Lauf, Windows 11): In keiner Antwort stand mehr `</think>`.

| Auftrag | vorher | nachher |
| --- | --- | --- |
| Datei lesen und antworten | richtig, als `request_human`, 144 s | richtig, als `reply`, 75 s |
| Zweite Leseaufgabe | nicht gemessen | Abbruch an der Frist der Probe (130 s): Das Modell dachte noch |
| Datei anlegen | Datei stimmt, Turn endet als `too-large`, 208 s | Datei stimmt, Turn endet richtig, 28 s und 23 s |

Einmal kam die Entscheidung nach dem Anlegen als `request_human` statt `reply`; das liegt am kleinen Modell. Der Chat ist nur mit dem Ersatz des Servers geprüft, nicht in der Oberfläche mit echtem Modell.

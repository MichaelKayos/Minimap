# Clickdummy-Werkbank: Clickdummies aus den echten Vue-Komponenten

Stand: 17. Dezember 2026. Kein Produktfeature: Die Werkbank dient nur der Entwicklung von Minimap. Tickets user-interface/14 bis 21.

## Ziel

Clickdummies sollen so nah an der App und so einheitlich wie möglich sein. Bisher ist ein Clickdummy eine einzelne HTML-Datei mit kopiertem CSS und nachgebautem Markup (Skill `ui-clickdummy`, Referenz `.scratch/workflow-board/prototype/epics/`). Jede Kopie veraltet, sobald sich eine Komponente ändert, und jeder Clickdummy sieht ein wenig anders aus als die App.

Künftig setzt ein Clickdummy die echten Komponenten, Stores, Texte und Stile der App zusammen. Neu ist nur, was der Clickdummy entwirft, und auch das ist schon Vue. Grundlage ist `npm run dev:web` (testing/16): Es zeigt die Oberfläche im Browser mit dem falschen Transport aus `tests/web/`, ohne Hauptprozess.

## Entscheidungen

Vom Nutzer am 17.12.2026 entschieden:

1. Ein Clickdummy ist ein Vue-Einstieg im Rahmen von `dev:web`, nicht eine Komponenten-Bibliothek für HTML-Dateien und kein Katalog wie Storybook. Er liegt weiter unter `.scratch/<bereich>/prototype/<thema>/`.
2. Angesehen wird er über einen Dev-Server mit Neuladen. Ein statischer Build macht ihn ohne Server teilbar, für Reviews und `impeccable shot` über `file:///`.
3. Erst Spec und Tickets, gebaut wird nach PR #85 auf einem eigenen Branch von main.

Vorschläge des Orchestrators, offen zur Abnahme:

4. Die Werkbank liegt unter `scripts/clickdummy/`: Vite-Konfiguration, Einstieg und ein kleines Kit. Sie nutzt den falschen Transport und die Beispieldaten aus `tests/web/` mit, statt sie zu kopieren.
5. Das Kit bietet `mountClickdummy({ root, data, language })`: Pinia, Katalog (de/en), `styles.css` und `window.minimap` aus `createApi` mit dem falschen Transport. Dazu kommen die Bausteine, die der Skill heute von Hand verlangt: Zustände über Hash-Links, ein Panel „Prototyp“ mit Protokoll der Schreibzugriffe, Schaltern für Randfälle und Zurücksetzen, und ein zweiter Datensatz für Last.
6. Ein Clickdummy darf alles aus `src/renderer` und `src/shared` importieren (Aliase wie in der App). `src/` importiert nie aus `.scratch/` oder `scripts/clickdummy/`; fallow und eine Lint-Regel prüfen das.
7. Ein Entwurf entsteht als `.vue` im Ordner des Clickdummys. Beim Bau des Tickets zieht er nach `src/` um, statt neu geschrieben zu werden.
8. Der statische Build ist eine einzige HTML-Datei mit allem darin, weil Chromium Module über `file:///` nicht lädt. Eine neue Abhängigkeit dafür nur, wenn ein eigenes kleines Vite-Plugin nicht reicht.
9. Die bestehenden HTML-Clickdummies bleiben, wie sie sind. Keine Migration außer dem Pilot.
10. Die CI baut den Pilot statisch. So fällt auf, wenn eine Änderung an Komponenten die Werkbank bricht.

## Tickets

| Nr. | Inhalt | Blockiert von |
|---|---|---|
| 14 | Gerüst: `npm run clickdummy -- <bereich>/<thema>` mit Kit und Grenze zu `src/` | – |
| 15 | Panel „Prototyp“, Hash-Zustände und zweiter Datensatz im Kit | 14 |
| 16 | Statischer Build als eine HTML-Datei, auch in der CI | 14 |
| 17 | Pilot: ein bestehender Clickdummy als Vue nachgebaut | 15, 16 |
| 18 | Skill `ui-clickdummy` und Rezept `docs/howto/clickdummy.md` auf die Werkbank | 17 |
| 19 | Knopf „Prototyp“ verdeckt nichts (Vorschlag aus dem Pilot) | 17 |
| 20 | Gleicher Start wie die App (Vorschlag aus dem Pilot) | 17 |
| 21 | Eigene Aktionen im Panel (Vorschlag aus dem Pilot) | 17 |

# Clickdummy: Einzeilige Kopfzeile und Fußzeile (sessions/65)

`npm run clickdummy -- sessions/fusszeile`, statisch `npm run clickdummy:build -- sessions/fusszeile` (`dist/clickdummy.html`, über `file:///`).

## Durchklicken

Die Zustände und Randfälle stehen im Panel „Prototyp“ (unten rechts). Der Pfeil rechts in der Fußzeile klappt sie auf eine Zeile ein und wieder auf; jedes Feld merkt sich das (localStorage, „Zurücksetzen“ im Panel leert es). Aufwand und Zahl zur Prüfung stehen in der Leiste oben, die für die Titelzeile des Fensters steht.

| Hash | Was |
|---|---|
| `#geteilt` | zwei Felder nebeneinander, wie im Bild der Anfrage |
| `#eins` | ein Feld |
| `#eingeklappt` | Fußzeilen in einer Zeile (ohne gemerkte Wahl) |
| `#braucht-dich` | eine Session braucht dich |
| `#startet` | neue Session, noch ohne Fußzeile |
| `#beendet` | beendete Session, ohne Limits |
| `#vier` | vier schmale Felder |
| `&limit-knapp` | Session-Limit bei 92 % |
| `&ohne-zahlen` | nur, was Minimap heute weiß |
| `&lange-namen` | langer Titel und Worktree |
| `&ohne-claude-statuszeile` | Terminal ohne die Statuszeile von Claude Code |
| `&lang=en`, `&host=darwin` | Sprache, System |

## Echt und erfunden

- Echt: Stile, Tokens, Icons, `ProviderBadge`, Statuswörter und -farben, Texte der Knöpfe aus dem Katalog.
- Entwurf: `PaneHeader.vue` (zieht in `SessionHeader.vue`), `PaneFooter.vue` (neue Komponente), Texte in `texte.ts` (ziehen in den Katalog).
- Erfunden: alle Zahlen (`daten.ts`). Das Terminal ist nachgebildet, der Browser hat keines; die Seitenleiste fehlt, der Hauptbereich füllt das Fenster; die Leiste oben zeigt von der Titelzeile nur Ordner und die neuen Angaben.
- Die Knöpfe der Kopfzeile tun nichts.

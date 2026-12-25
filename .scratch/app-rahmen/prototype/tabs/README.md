# Clickdummy: Tabs im Hauptbereich

Plan: [`specs/tabs.md`](../../specs/tabs.md), Tickets 91 bis 100. Das echte Fenster der App (`App.vue`) mit Beispieldaten; neu ist nur die Leiste der Tabs über dem Hauptbereich.

- Mit Neuladen: `npm run clickdummy -- app-rahmen/tabs`
- Ohne Server: `npm run clickdummy:build -- app-rahmen/tabs`, dann `dist/clickdummy.html#<zustand>` über `file:///`.

## Durchklicken

1. **Workspace → Seite → zurück:** Im Zustand `#workspace` ist „Umsetzung Anmeldung“ vorn. Im Ribbon „Feature Backlog“ wählen: Die Seite steht schon im losen Tab (kursiv), dieser kommt nach vorn. In der Seitenleiste „Anmeldung“ wählen: Das Board ersetzt den Inhalt des losen Tabs. Ein Klick auf „Umsetzung Anmeldung“ zeigt die drei Felder wie zuvor.
2. **Ein Zuhause:** Im Board bei #01 „Öffnen“: Die Session steht schon in „Review PR 42“, dieser Tab kommt nach vorn, ihr Feld ist aktiv. Dasselbe über die Kachel im Raster.
3. **Loser Tab wird Workspace:** Eine Session, die in keinem Tab steht (Raster, „Erstes Konzept“), öffnet im losen Tab. Teilen im Feld macht ihn zum Workspace-Tab „Workspace 2“ mit nur diesem Feld; die Anordnungen der anderen Tabs bleiben.
4. **Behalten und speichern:** Doppelklick auf den losen Tab behält ihn (nicht mehr kursiv). Rechtsklick auf einen unbenannten Workspace-Tab: „Als Workspace speichern …“ benennt ihn in der Leiste. Doppelklick auf einen Workspace-Tab benennt um.
5. **Braucht dich:** „Review PR 42“ trägt Punkt und Wort; schmal (unter 200 px Breite des Tabs, etwa im Zustand `#ueberlauf`) Punkt und Zahl, das Wort steht im Namen für Vorleser und im Tooltip.
6. **Überlauf:** `#ueberlauf` mit zwanzig Tabs: Tabs werden bis 120 px schmal, dann rollt die Reihe. `#alle-tabs` öffnet die Liste mit Suche (↑ ↓, Enter, Esc).
7. **Schließen:** ✕, Mittelklick, Entf oder Alt+W schließt; der Nachbar rechts kommt nach vorn. Am letzten Tab zeigt ✕ die Sessions im losen Tab.
8. **Zurück:** Nach einem Wechsel des Tabs bringt „Zurück“ den vorigen Tab nach vorn.
9. **Tastatur:** Tab in die Leiste, ← → wandern, Enter oder Leertaste zeigt, Entf schließt, Umschalt+F10 öffnet das Menü, Alt+Umschalt+Bild↑/↓ verschiebt den Tab. Ziehen ordnet um.

## Hash-Links

| Zustand | Was |
|---|---|
| `#workspace` | Zwei Workspace-Tabs und ein loser Tab (Feature Backlog), der erste vorn |
| `#loser-tab` | Derselbe Satz, der lose Tab vorn |
| `#ein-tab` | Ein unbenannter Workspace-Tab |
| `#ueberlauf` | Zwanzig Tabs |
| `#alle-tabs` | Zwanzig Tabs mit offener Liste „Alle Tabs“ |

Dazu `&lang=en`, `&host=darwin`, `&panel` wie in jedem Clickdummy.

## Echt und erfunden

- **Echt:** Fenster, Ribbon, Seitenleiste, Felder, Board und Raster der App mit dem falschen Transport; Wechsel eines Tabs ist ein `navigate` mit `restore` im echten View-Store (wie Zurück und Vor), mit `adoptIds`.
- **Erfunden:** die Leiste (`TabLeiste.vue`), das Modell (`tabs.ts`, zieht nach `src/renderer/src/frame/tabs.ts`) und die Verteilung dessen, was die App öffnet (`use-tabs.ts`, hört auf `onNavigated`). Neue Texte in `texte.ts`.
- **Nicht gezeigt:** Merken nach dem Neustart (95); Verlauf je Tab (96: Zurück und Vor der Titelzeile laufen hier über alle Tabs, ein Schritt auf die Anordnung eines anderen Workspace-Tabs bringt diesen nach vorn); Mod+W am letzten Tab; Feld in anderen Tab ziehen (100); eine Session, die im Hintergrund zu „braucht dich“ wird (die Ansage ist gebaut, die Beispieldaten ändern keinen Status); „Abbrechen“ bei ungespeicherter Datei beim Wechsel (im Clickdummy fragt der Wechsel noch wie die App von heute; nach Entscheidung 21 fragt er nie); wohin neue Session, Cmd+P und „Daneben öffnen“ kommen (Entscheidung 22; hier wie die App von heute); der montiert gelassene Workspace hinter einer Seite (Entscheidung 20; hier baut der Rückweg neu auf).
- **Noch alt:** Seitenleiste „Workspaces“ und Umschalter zeigen weiter „Aktuelle Anordnung“ (entfällt mit 93).
- **Keine Lastdaten:** `#ueberlauf` und `#alle-tabs` sind der Lastfall (zwanzig Tabs); `&last` gibt es nicht.

## Abweichungen im Browser

- Strg+Tab, Strg+W und Strg+Ziffer gehören dem Browser. Der Clickdummy nimmt dafür Alt+Bild↓/↑ (nächster, voriger Tab), Alt+1 bis Alt+9, Alt+W (Tab schließen) und Alt+T (neuer Workspace-Tab). In der App gelten Entscheidungen 10, 24 und 25 (Cmd+T bzw. Ctrl+T außerhalb des Terminals).
- Mittelklick schließt einen Tab; Strg-Klick „in neuem Tab öffnen“ aus Ribbon und Seitenleiste ist nicht nachgebildet.
- Terminals verbinden sich im Browser nie; die Felder zeigen „Terminal wird verbunden …“.

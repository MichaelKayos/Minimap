# Feste Kern-Erweiterungen in Einstellungen › Erweiterungen ausprobieren

Der Clickdummy für G4 des Plans [App-Rahmen als reine Hülle](../../specs/app-rahmen-als-huelle.md) (Entscheidungen 8 und 25). Er zeigt, wie die Liste aussieht, wenn jeder feste Kernbereich eine eigene Zeile bekommt, und ob sie dann eine Gliederung braucht. Entschieden ist die eingeklappte Gruppe (`#eingeklappt`, Entscheidung 32) mit 16 Zeilen (Entscheidungen 34, 35 und 56).

## Öffnen

- Mit Neuladen: `npm run clickdummy -- oberflaechen-architektur/feste-erweiterungen`, dann die Adresse aus der Ausgabe.
- Ohne Server: `npm run clickdummy:build -- oberflaechen-architektur/feste-erweiterungen` schreibt `dist/clickdummy.html` (nicht im Repo, 1,1 MB). Die Datei öffnet über `file:///` im eigenen Browser; die Browser-Ansicht der Claude-App zeigt sie nicht, weil sie dort keinen `sessionStorage` bekommt.

Der Knopf **Prototyp** unten rechts (gestrichelt, nicht Teil der App) öffnet das Panel der Werkbank: Zustand, Sprache, Randfall, Lastdaten.

## Zustände

| Hash | Was |
|---|---|
| `#heute` | Die Liste von heute: 14 Zeilen, die festen Kernteile in einer Zeile „Immer an: Sessions · Terminal · Dateien · Feature Backlog · Fenster · Einrichtung“ |
| `#zeilen` | Entscheidung 8: jede feste Kern-Erweiterung als Zeile, 29 Zeilen im Abschnitt „Eingebaut“ |
| `#gruppe` | Variante: die 16 festen unter der Überschrift „Immer an“, aufgeklappt |
| `#eingeklappt` | Gewählt: dieselbe Gruppe zu, mit ihrer Zahl |
| `#zeilen&fehlgeschlagen`, `#eingeklappt&fehlgeschlagen` | Randfall: die feste Erweiterung „Sessions“ ist abgestürzt |
| `#zeilen&last` | Lastdaten: zwölf Erweiterungen „Für alle Ordner“ dazu |
| `#zeilen&lang=en` | Englisch; geht mit jedem Zustand |

Zum Durchklicken:

1. `#heute`, `#zeilen`, `#gruppe`, `#eingeklappt` nacheinander öffnen und die Länge der Seite vergleichen.
2. Mit Tab durch die Liste gehen. Jeder Schalter ist ein Halt, die Leertaste schaltet. Eine feste Zeile hat keinen Schalter und ist kein Halt.
3. In `#eingeklappt` mit Tab auf „Immer an“ gehen und Enter drücken: Die Gruppe klappt auf.
4. Den Randfall dazuschalten und die Zeile „Sessions“ suchen.

## Was echt ist und was erfunden

- Echt: die Komponenten `SettingsExtensions.vue` und `ExtensionRow.vue`, die 14 Zeilen von heute samt Ordnung (schaltbare vor festen, je nach Kennung), alle Texte der Zeilen und die Überschrift „Immer an“ (Katalog `extensions.fixed`).
- Erfunden: die 15 neuen Zeilen in [`eintraege.ts`](eintraege.ts), alle fest: `sessions`, `terminal`, `board`, `workflows`, `explorer`, `preview`, `work-contexts`, `settings`, `costs`, `autopilot`, `agent-access`, `project-map`, `outside-import`, `whiteboard`, `accounts` (Entscheidungen 34, 35 und 56). Die Namen sind ein Vorschlag, wo der Katalog heute keinen hat.
- Erfunden: die Gruppe „Immer an“ als aufklappbarer Abschnitt mit Zahl. Sie besteht aus der echten Zeile und einem `details`-Element des Entwurfs.
- Die Schalter merken sich ihren Stand nur im Clickdummy.

## Beobachtungen

Gesehen in Bildern eines Browsers ohne Fenster (1030 px breit, Deutsch und Englisch), Tastatur dort mit Tab, Leertaste und Enter geprüft. Nicht geprüft: Screenreader, schmale Breiten, helles Farbschema.

- Höhe des Inhalts bei 1030 px Breite: `#heute` 1082 px, `#zeilen` 1846 px, `#gruppe` 1888 px, `#eingeklappt` 1039 px.
- In `#zeilen` stehen 16 Zeilen ohne Schalter am Ende von „Eingebaut“. Die Orte „Für alle Ordner“ und „Aus diesem Ordner“ rutschen unter den ersten Bildschirm.
- In der verworfenen Fassung `#zeilen` verliert eine fehlgeschlagene feste Erweiterung das Wort „fest“ und rutscht zwischen die schaltbaren, weil die Liste nach dem Zustand ordnet. In der Gruppe bleibt sie an ihrem Platz.
- Die Zeile „Einstellungen“ der festen Erweiterung `settings` steht neben dem Knopf „Einstellungen“ der Zeilen mit eigenen Einstellungen.
- Tastatur: In `#gruppe` und `#eingeklappt` ist nach „Immer an“ kein Halt mehr in der Gruppe. Das passt, solange eine feste Zeile nichts zum Bedienen hat.

## Entschieden und offen

- Entschieden: die eingeklappte Gruppe (Entscheidung 32) und ihre 16 Zeilen (Entscheidungen 34, 35 und 56).
- Entschieden: „Fenster“ und „Einrichtung“ der heutigen Zeile entfallen; die Gruppe zählt nur Erweiterungen (Entscheidung 46).
- Entschieden: Ist eine feste Erweiterung fehlgeschlagen, klappt die Gruppe von selbst auf, ihre Überschrift nennt die Zahl („Immer an 16 · 1 fehlgeschlagen“), und die Zeile bleibt in der Gruppe (Entscheidung 47). Zu sehen in `#eingeklappt&fehlgeschlagen`.
- G4 ist damit erfüllt (Luis, 24.12.2026).

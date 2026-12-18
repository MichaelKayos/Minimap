# Übersicht der Tastenkürzel ausprobieren

Es gibt zwei Fassungen:

- **Vue-Fassung (Pilot der Clickdummy-Werkbank, user-interface/17):** [`main.ts`](main.ts), [`Uebersicht.vue`](Uebersicht.vue) und [`zustaende.ts`](zustaende.ts). Sie zeigt das echte Fenster der App (`App.vue`) mit den Beispieldaten aus `tests/web/` und darin die echte Übersicht (`KeyOverviewDialog.vue`, `KeyOverviewRow.vue`) mit den Kürzeln aus dem Befehls-Register und dem Katalog (`src/shared/key-overview.ts`). Nichts ist nachgebaut, kein CSS kopiert.
- **HTML-Fassung (Dezember 2026, vor dem Bau):** [`clickdummy.html`](clickdummy.html), eine Datei mit kopiertem CSS und nachgebautem Markup, Stand der Spec vom 14. Dezember 2026. Sie bleibt liegen, wie sie ist.

## Vue-Fassung öffnen

- Mit Neuladen: `npm run clickdummy -- hotkeys-anzeigen/uebersicht`, dann die Adresse aus der Ausgabe (Port 5175 oder der nächste freie).
- Ohne Server: `npm run clickdummy:build -- hotkeys-anzeigen/uebersicht` schreibt `dist/clickdummy.html` (nicht im Repo, rund 26 MB, weil das ganze Fenster der App darin steckt). Die Datei öffnet über `file:///…/dist/clickdummy.html#offen`, auch für `impeccable shot`.

Zum Durchklicken:

1. Ins Fenster klicken und `?` drücken: Die Übersicht öffnet, der Fokus steht im Filter. In einem Feld (etwa dem Filter der Seitenleiste) oder einem Terminal bleibt `?` ein Zeichen.
2. Cmd+/ (macOS) bzw. F1 (Windows, Linux) steht für die Taste des Menüs: Sie schaltet die Übersicht um, auch aus dem Terminal. Der Browser hat kein natives Menü; `Uebersicht.vue` fängt die Taste aus dem Befehls-Register ab, wie das Menü es täte.
3. „Hilfe → Tastenkürzel“ ist im Panel der Zustand „Übersicht offen“.
4. Im Filter tippen: nach Aktion („speichern“), Bereich („board“) oder Taste („shift+r“, „cmd+k“). Esc leert zuerst den Filter, dann schließt es; ↑/↓ rollen die Liste.

Der Knopf **Prototyp** unten rechts (gestrichelt, nicht Teil der App) öffnet das Panel der Werkbank: Zustand, System (macOS, Windows, Linux), Sprache, der Randfall „Fenster der Startseite“, Zurücksetzen und das Protokoll der Schreibzugriffe. Es bleibt auch über dem offenen Dialog bedienbar.

Hash-Links (Vorgabe ohne Hash: `#fenster`, macOS, Deutsch):

| Vue-Fassung | HTML-Fassung | Was |
|---|---|---|
| `#fenster` | (ohne Hash) | Fenster, Übersicht zu |
| `#offen` | `#open` | Übersicht offen |
| `#offen&host=win32` | `#open&host=win32` | unter Windows, mit dem Abschnitt Terminal |
| `#filter` | `#q=shift` | Filter „shift“ |
| `#keine-treffer` | `#q=zzz` | keine Treffer |
| `#offen&host=linux&lang=en` | `#open&lang=en&host=linux&where` | Linux, Englisch |
| `#offen&startseite` | – | Fenster der Startseite: nur die Kürzel, die dort gelten |
| – | `#open&cols=two&where=0` | verworfene Varianten: zwei Spalten, ohne Ort |
| `&panel` | `&panel` | öffnet das Panel bzw. die Leiste |

Lastdaten gibt es nicht: Die Kürzel kommen aus dem Register, nicht aus Daten des Clickdummys, und die längste Liste ist die unter Windows (`host=win32`).

## Alt und neu nebeneinander

Zustand „Übersicht offen“ unter macOS, links die HTML-Fassung (`#open`), rechts die Vue-Fassung (`#offen`, statischer Build über `file:///`). In den Bildern der Vue-Fassung ist der Knopf „Prototyp“ ausgeblendet: Er gehört nicht zur App und deckte bei 700 px den Fuß des Dialogs zu.

| Breite | HTML-Fassung | Vue-Fassung |
|---|---|---|
| 1280 px | ![HTML-Fassung, 1280 px](assets/alt-1280.png) | ![Vue-Fassung, 1280 px](assets/neu-1280.png) |
| 1030 px | ![HTML-Fassung, 1030 px](assets/alt-1030.png) | ![Vue-Fassung, 1030 px](assets/neu-1030.png) |
| 700 px | ![HTML-Fassung, 700 px](assets/alt-700.png) | ![Vue-Fassung, 700 px](assets/neu-700.png) |

Die Vue-Fassung mit dem Panel „Prototyp“ über dem offenen Dialog:

![Vue-Fassung mit Panel, 1280 px](assets/neu-1280-panel.png)

## Abweichungen zur App

**HTML-Fassung** (alle Stand 14. Dezember 2026, vor dem Bau):

- Der Hintergrund ist eine Andeutung: Titelzeile „Minimap · Hilfe“, Seitenleiste mit Baum, drei Kacheln und ein Terminal. Die App zeigt Titelzeile, Navigationsleiste, Explorer und das Raster der Sessions.
- Die Liste ist von Hand abgeschrieben und veraltet: Es fehlen unter anderem Schnellstart 1–3, „Commit · Commit-Nachricht“ und die Suchen mit Ort („Im Dokument suchen · Markdown-Vorschau“, „Nachrichten durchsuchen · Inbox“). Titel weichen ab („Datei speichern“ statt „Speichern“, „Alles durchsuchen“ statt „Suchen“, „Ordner öffnen“ ohne „…“), ebenso die Reihenfolge in „Allgemein“.
- Die Taste des Menüs unter Windows und Linux ist Ctrl+/; die App nimmt F1 (Ctrl+/ ist verworfen, siehe Spec „Öffnen“).
- Die Zeilen sind 13 px statt 14 px groß und haben eine Fläche beim Überfahren; die App hat keine.
- Der Fuß zeigt „↑↓“ in einer Kappe, die App zwei Kappen „↑“ „↓“.
- Ein Treffer des Filters in einer Taste ist nicht hervorgehoben; die App rahmt die Kappe in der Akzentfarbe.
- Zwei Spalten und „Ort als zweite Angabe“ aus sind verworfene Varianten, die es in der App nicht gibt. Die Vue-Fassung zeigt sie nicht.
- Die Leiste „Was passiert ist“ meldet Ereignisse (geöffnet über `?`, Zeichen ans Terminal); das Panel der Werkbank zeigt nur Schreibzugriffe über den Transport.

**Vue-Fassung:** In der App-Fläche keine. Anders als in der App, aber außerhalb der Übersicht:

- Das native Menü fehlt im Browser; seine Taste fängt `Uebersicht.vue` ab, „Hilfe → Tastenkürzel“ ist ein Zustand im Panel.
- Die Daten sind die Beispieldaten von `npm run dev:web` (Umgebung „Nordlicht“), Terminals ohne Ausgabe.
- Das Kit führt nicht alles aus, was `src/renderer/src/main.ts` beim Start tut (Gleichtakt der pulsierenden Punkte, Terminalschrift vorladen, Fehlerbericht an den Hauptprozess). In den Bildern sieht man davon nichts.

Grundlage sind die Entscheidungen in [`../../spec.md`](../../spec.md) („Ziel“, „Öffnen“, „Grenzen“) und die Tickets [01](../../issues/01-initial-concept.md) bis [04](../../issues/04-uebersicht-oeffnen.md).

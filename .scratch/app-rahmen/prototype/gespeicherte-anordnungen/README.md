# Feste Anordnungsvorlagen und gespeicherte Ansichten ausprobieren

[Clickdummy öffnen](clickdummy.html). Die Datei läuft direkt im Desktop-Browser. Grundlage ist der [Plan für Anordnungsvorlagen und gespeicherte Ansichten](../../specs/gespeicherte-anordnungen.md). Der [Review mit Vorher-nachher-Messung](../../specs/gespeicherte-anordnungen-review.md) hält die Politur fest.

Farben, Grundelemente und Feldköpfe stammen aus der App und dem [Felder-Clickdummy](../felder/README.md). Minimap-Dateinamen und Ordner sind Beispiele aus dem Projekt. Sessions, Terminals, Dateiänderungen und Schreibvorgänge sind simuliert. Ein Neuladen setzt die Daten auf den Zustand des Hash-Links zurück.

## Zum Durchklicken

1. **Vorlage anlegen.** In der Sessions-Übersicht den Pfeil neben „Workspace“ anklicken und „Neue Vorlage …“ wählen. „Groß links“ hat drei feste Felder. Nach der Namensvergabe erscheint die Vorlage im selben Menü. „Als Anordnungsvorlage speichern …“ übernimmt alternativ die aktuelle Form und die Teilergrößen.
2. **Vorlage füllen.** Die Vorlage anklicken, „Leer öffnen“ wählen und über die Felder eine bestehende Session, ein Terminal oder eine Datei auswählen. „Neue Session“ und „Neues Terminal“ starten direkt im gewählten Feld. Ein bestehender Eintrag aus der Seitenleiste lässt sich auf einen freien Platz ziehen.
3. **Gefüllte Ansicht speichern.** „Als Ansicht speichern …“ wählen, etwa „Review PR 42“. Über das Menü zu „Umsetzung“ und zurück springen. Die Belegung, Teilergrößen und der aktive Platz werden während des Durchlaufs je Ansicht gemerkt. Die „Aktuelle Anordnung“ ist als eigener Einstieg erreichbar.
4. **Feste Plätze prüfen.** Ein belegtes Feld lässt sich leeren und behält dabei seinen Platz. Das × an einem leeren Feld schließt den Platz in der aktuellen Anordnung. Beim erneuten Öffnen der Vorlage stehen wieder alle ursprünglichen Plätze bereit. Eine freie Anordnung erlaubt außerdem das Teilen und Verschieben der Felder.
5. **Geschützten Wechsel prüfen.** In einem Dateifeld tippen und in eine Ansicht wechseln, die diese Datei nicht zeigt. „Abbrechen“ lässt den Entwurf und die Ansicht bestehen. „Speichern“ und „Verwerfen“ führen den Wechsel mit der jeweiligen simulierten Dateiaktion aus.
6. **Zur Übersicht und zurück.** In der Seitenleiste den Reiter „Sessions“ öffnen. „Alle Sessions“ zeigt die Übersicht. „Workspace“ öffnet die zuletzt aktive Arbeitsanordnung und das Plus in derselben Zeile öffnet die Workspace-Auswahl. Der geteilte Knopf „Workspace“ im Kopf der Übersicht bietet dieselben Aktionen über die Hauptfläche und den Pfeil. Strg+Umschalt+L beziehungsweise Cmd+Umschalt+L öffnet das Menü direkt aus einem Feld. Die Teiler nehmen Pfeiltasten sowie Pos1 und Ende an.
7. **Detailansicht und Feldaktionen.** Eine Session, Datei oder ein Terminal in der Seitenleiste anklicken. Die Detailansicht zeigt den Inhalt im ganzen Hauptbereich. „Workspace“ führt zur bisherigen Anordnung zurück. Die Kopfzeile bietet je nach Feld „Daneben“, Vergrößern, weitere Aktionen und Schließen. Bei Markdown wechselt sie zwischen „Gerendert“ und „Quelltext“.
8. **Anordnung per Drag-and-drop bauen.** In einer freien Anordnung eine Session aus dem Session-Baum oder „Daneben“-Picker, eine Datei aus dem Explorer oder einen vorhandenen Feldkopf an eine Feldkante ziehen. Die Vorschau zeigt die kommende Teilung. Der äußere Rand erzeugt eine Zeile oder Spalte über den Workspace. In einem freien Feld belegt die Mitte den Platz. Eine Datei in der Terminalmitte fügt ihre `@Pfad`-Erwähnung ein. Die feste Anordnung behält beim Füllen ihre Feldanzahl.
9. **Ohne Ziehen arbeiten.** „Feld verschieben …“ im Feldmenü nimmt ein Ziel und eine Kante an. Im Workspace-Menü wechseln Alt+Pfeil nach unten und oben zwischen den Gruppen. Umschalt+F10 öffnet die Aktionen der fokussierten Zeile.

## Einstiege

| Zustand | Einstiegslink |
| --- | --- |
| Sessions-Übersicht mit Workspace | [Übersicht](clickdummy.html) |
| Review mit Session, Datei und einem freien Feld | [Review](clickdummy.html#review) |
| Einzelne Datei in der Detailansicht | [Dateidetail](clickdummy.html#detail=spec) |
| Umschalter und unterscheidbare Miniaturen | [Umschalter](clickdummy.html#picker) |
| Neue Vorlage mit Geometrieauswahl | [Neue Vorlage](clickdummy.html#create) |
| Ordner ohne gespeicherte Ansichten | [Neuer Ordner](clickdummy.html#fresh) |
| Vorlage mit drei freien Feldern | [Leere Vorlage](clickdummy.html#empty) |
| Drei belegte Felder und eine kleinere Zielvorlage | [Kapazitätskonflikt](clickdummy.html#capacity) |
| „Daneben“ in einem vollen Workspace | [Workspace ist voll](clickdummy.html#beside-capacity) |
| Zwei zusätzlich benötigte Felder aus einer Detailansicht | [Kapazität für mehrere Felder](clickdummy.html#beside-capacity&multi) |
| Volle feste Anordnung | [Voll](clickdummy.html#full) |
| Beim Umschalten abgefragter Dateientwurf | [Wechsel mit Entwurf](clickdummy.html#dirty&guard) |
| Erwartete, inzwischen fehlende Datei | [Fehlender Inhalt](clickdummy.html#missing) |
| Lange Namen und viele Einträge | [Viele Ansichten](clickdummy.html#stress&panel) |

Der Knopf **Prototyp** bietet Beispieldaten, einen simulierten Neustart mit ausgelaufenen Terminals, das Protokoll und Zurücksetzen. Die Ansichten wechseln innerhalb eines Fensters. Terminalprozesse, Zugriff auf echte Dateien, dauerhafte Speicherung und die Integration in Electron folgen erst in der Implementierung.

## Erkenntnisse aus der UI-Recherche

- „Workspace“ sitzt im Kopf der Sessions-Übersicht. Die Suche erhält sofort den Fokus und die aktuelle Ansicht ist in der Liste markiert. Ansichten und Vorlagen haben eigene Gruppen, unterschiedliche Miniaturen und lesbare Anzahlen. Die Suche filtert beide Gruppen. [WezTerm Launcher](https://wezterm.org/config/lua/keyassignment/ShowLauncherArgs.html) · [VS Code Quick Picks](https://code.visualstudio.com/api/ux-guidelines/quick-picks#using-separators)
- Benannte Ansichten sind direkt wählbar. Eine Vorlage bietet bei vorhandenen Inhalten eine bewusste Auswahl mit Kapazitätsangabe. Das Speichern der laufenden Anordnung sitzt neben dem erneuten Öffnen. [Warp Tab Configs](https://docs.warp.dev/terminal/windows/tab-configs/) · [iTerm2 Arrangements](https://iterm2.com/documentation-menu-items.html)
- Die Zeilenaktion und ihr Menü sind getrennt fokussierbare Knöpfe. Nach einem Abbruch führt der Fokus zum Auslöser zurück. Ein freies Feld ist per Klick, per Tastatur und als Ablageziel benutzbar. [W3C Listbox Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/) · [W3C Dialog Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) · [W3C Alternativen zum Ziehen](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)

Zur Entscheidung stehen die Form der Neuanlage, die Standardaktion bei einer belegten Anordnung und das automatische Merken je benannter Ansicht. Der Clickdummy zeigt dafür eine prüfbare Variante.

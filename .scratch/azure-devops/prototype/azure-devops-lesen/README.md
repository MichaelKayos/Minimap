# Azure DevOps ausprobieren

Clickdummy zu [Ticket 01](../../issues/01-clickdummy.md), nach dem Plan [Azure DevOps lesen](../../specs/azure-devops-lesen.md). Er zeigt den Hauptbereich neben der Seitenleiste, nicht das ganze Fenster.

## Öffnen

- Mit Neuladen: `npm run clickdummy -- azure-devops/azure-devops-lesen`, dann die Adresse aus der Ausgabe.
- Ohne Server: `npm run clickdummy:build -- azure-devops/azure-devops-lesen` schreibt `dist/clickdummy.html` (nicht im Repo, rund 1,1 MB).

Der Knopf **Prototyp** unten rechts gehört nicht zur App. Er wechselt Zustand, Randfall, Last, System und Sprache.

## Durchklicken

1. **Verbinden:** `#verbinden` ist aus `origin` vorbelegt. „Verbinden“ öffnet die Bestätigung, danach läuft kurz die Prüfung, dann steht das Backlog leer da.
2. **Backlog:** „Abrufen“ läuft etwa drei Sekunden und lässt sich abbrechen. Ein zweiter Abruf trifft auf zwei von Hand geänderte Dateien und fragt nach. In der Liste gehen Pfeiltasten, Pos1, Ende und Enter; eine Zeile öffnet die Datei.
3. **Pull Requests:** `#prs` zeigt Azure-PRs neben einem GitHub-PR. Azure-Zeilen und der mehrdeutige PR öffnen die Details.

## Hash-Links

| Link | Was |
|---|---|
| `#verbinden`, `#verbinden-frage`, `#verbinden-prueft` | nicht verbunden, Bestätigung, Prüfung läuft |
| `#verbinden-fremd`, `#verbinden-geaendert` | Verbindung aus dem Repository, noch nicht bestätigt; nach einem Pull geändert. Die Liste aus den Dateien steht darunter |
| `#grund-az`, `#grund-erweiterung`, `#grund-anmeldung`, `#grund-zugriff`, `#grund-zeit`, `#grund-netz` | warum Verbinden nicht ging |
| `#neu`, `#bestaetigt`, `#laeuft`, `#backlog`, `#leer` | noch nie abgerufen, Dateien da und hier nie abgerufen, Abruf läuft, Liste, nichts offen |
| `#abgebrochen`, `#abgemeldet`, `#zu-viele` | der Abruf brachte nichts Neues, der alte Stand bleibt |
| `#ueberschreiben`, `#datei`, `#trennen` | Rückfrage zu geänderten Dateien, Datei, Trennen |
| `#prs`, `#pr`, `#pr-bestanden`, `#pr-veraltet`, `#pr-unbekannt` | Übersicht, Checks in vier Zuständen |
| `#pr-ohne-diff`, `#pr-mehrdeutig`, `#pr-ungeladen` | Commits fehlen lokal, zwei passende Azure-PRs, Azure-Liste nie geladen |
| `&last` | 1.176 Work Items, 66 offene PRs |
| `&ohne-origin`, `&lange-namen` | Randfälle |
| `&lang=en`, `&host=darwin`, `&panel` | Sprache, System, Panel |

## Echt und erfunden

- **Echt:** Stile, Dialograhmen, Ladeanzeige, Filter der PR-Übersicht, GitHub-Zeile, Ansicht der Änderungen, Texte der PR-Ansicht.
- **Entwurf:** Verbinden, Backlog-Seite, Azure-Zeile, Checks und der Kopf der PR-Ansicht. Ihre Texte stehen in `texte.ts` auf Deutsch und Englisch.
- **Erfunden:** alle Daten. Kein Aufruf geht an az oder Azure DevOps.

## Abweichungen zur App

- Statt der Dateivorschau zeigt `#datei` den Text der Datei.
- Die Details eines Azure-PRs zeigen nur „Übersicht“ und „Änderungen“. Wie sich Entwicklung, Diskussion, Review und Historie verhalten, zeigt der Clickdummy nicht.
- „GitHub abgleichen“, „Neuer PR“, Favorit und Rang der Azure-Zeilen tun nichts; eine GitHub-Zeile öffnet nichts. Board und Sortierung wirken nicht.
- [#324](https://github.com/MichaelKayos/Minimap/pull/324) ändert die PR-Ansicht. Kopf und Details werden vor Ticket 06 daran angeglichen.

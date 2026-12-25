# Page Widgets: was es in Minimap schon gibt

**Stand:** 25. Dezember 2026. Grundlage für den [Plan](../../specs/page-widgets.md).

Gelesen auf `pr-357/entwurf-g5` (`8ad8ca47ee`), `pr-369/stand` (`7b67d62f4a`) und `worktree-projekt-dashboard` (`cf6bef46e1`). Pfade ohne Angabe gelten für den ersten. „Rahmen-Plan“ ist dort `.scratch/oberflaechen-architektur/specs/app-rahmen-als-huelle.md`, „Zielarchitektur“ auf dem zweiten `.scratch/architecture/specs/zielarchitektur.md`. Diese Stände ändern sich noch; vor einem Entwurf neu lesen.

## Maße

| Was | Wert | Stelle |
| --- | --- | --- |
| Fenster | mindestens 640 x 420 px, Vorgabe 1200 x 800 px | `src/main/windows/window-state.ts` |
| Leisten | 200 bis 480 px, Vorgabe 252 px | `src/shared/sidebar-width.ts` |
| Ribbon | 44 px, ausgeklappt 176 px | `src/renderer/src/frame/sidebar-width.ts` |
| Rest neben beiden Leisten | mindestens 320 px | `src/renderer/src/stores/sidebar.ts`, `rightMax` |
| Linke Leiste als Schublade | bis 760 px Fensterbreite | `src/renderer/src/frame/sidebar-drawer.ts` |
| Titelzeile, Leiste der Tabs | 40 px und 32 px hoch | `src/renderer/src/styles/tokens.css`, `src/renderer/src/components/frame/TabBar.vue` |
| Sessions-Raster | Spalten ab 428 px, Zeilen ab 240 px, Abstand 14 px; zwei Spalten erst ab 1244 px Fensterbreite | `src/renderer/src/components/sessions/SessionOverview.vue` |
| Feld | mindestens 240 x 160 px | `src/renderer/src/frame/layout.ts` |
| Board | Details neben dem Board ab 820 px, darunter darüber | `src/renderer/src/components/workflow/WorkflowView.vue` |
| Studio | Seite 560 px, Rückmeldungen 300 px, Chat 380 px; linke Leiste zu unter 1440 px Fensterbreite | `src/renderer/src/frame/studio-layout.ts` |

Rechnung für das Fenster der Vorgabe: 1200 − 44 (Ribbon) − 252 (linke Leiste) = 904 px. Mit rechter Leiste (252 px) 652 px. Mit zwei Bereichen zu je 200 px noch 252 px. Die 200 px sind angenommen, das Mindestmaß der Leisten. Höhe: 800 − 40 − 32 = 728 px, abzüglich der Statusleiste rund 700 px.

## Rahmen und Vertrag

- Die Regionen sind eine geschlossene Menge (A2; dort auch als Entscheidung `app-rahmen-als-reine-huelle` unter `docs/adr/`). Eine Ansicht steht in linker Leiste, Hauptbereich oder rechter Leiste (A3).
- `ViewSpec` kennt keine Mindestgröße und nichts für Flächen um den Inhalt. Nächstes Vorbild ist `sidebars: { foldLeftBelow, rightWidth }`.
- Eine Ansicht darf andere aufnehmen; `place.region` kennt dafür `nested` (A15, Entscheidung 49). Eingebettet hat den niedrigsten Rang nach rechter Leiste und Feld.
- Fokus, Esc, Verlauf und Ansagen bleiben beim Rahmen (A8). Neue Arten von Beitrag brauchen eine Form im Manifest (A20). Unbekanntes bleibt gespeichert (A10). Ausfall hat vier Gründe (A18).
- Höchstens 100 ms bis zum Erscheinen einer geladenen Ansicht sind gesetzt, nicht gemessen (Entscheidung 89).
- Der Entwurf ist angenommen (Entscheidung 90), das Urteil zu G5 stand beim Lesen aus. Register und `ViewHost` sind nicht gebaut.
- Die Browser-Vorschau im Studio liegt über dem HTML der App; für Dialoge wird sie als Bild eingefroren ([ADR 0020](../../../../docs/adr/0020-design-studio-zeigt-seiten-in-einer-webcontentsview-mit-cdp.md)).
- Je Inhalt gibt es ein Zuhause, gezeichnet werden höchstens zwei Tabs ([ADR 0049](../../../../docs/adr/0049-tabs-im-hauptbereich.md)).

## Speicher und Rechte

- Tabs liegen je Umgebung in `layouts.json`, 500 ms gedrosselt geschrieben; bei zwei Fenstern gilt der letzte Stand (`src/main/windows/layout-store.ts`). Der gespeicherte Baum kennt nur Felder und Teilungen.
- Leistenbreiten gelten für die ganze App, der gewählte Ribbon-Bereich je Ordner.
- Zustand der Oberfläche gehört in eigene Dateien, nicht in die Einstellungen (Zielarchitektur, E131). Eine Einstellung gilt für die App oder für den Ordner, nie für beides (E101).
- Einer Erweiterung vertrauen heißt, ihr die Rechte des Besitzers geben (E86). Die Vertrauensfrage zeigt Dienste und Operationen und kommt bei Änderung erneut (E138, E162; das Feld heißt nach E183 `calls`).
- Das Manifest nimmt unter `contributes` heute Befehle, Seiten, Feldarten, Statuswörter, Ribbon-Bereiche und einen Abschnitt der Einstellungen (`src/shared/extension-api/manifest.ts`). Widgets fehlen.

## Bausteine

- Vorhanden: Teiler mit Maus und Tasten (`components/frame/SplitDivider.vue`, `frame/divider-keys.ts`), Rechnung mit Mindestgrößen (`frame/split-view.ts`), Umordnen in einer Reihe (`composables/use-slot-drag.ts`), Bewegung mit Pfeiltasten in einem Raster (`sessions/grid-navigation.ts`).
- Beim Ribbon gibt es Ordnen und Ausblenden mit Weg ohne Ziehen, Zurücksetzen und Erhalt unbekannter Einträge ([Seitenleiste](../../../app-rahmen/specs/seitenleiste.md)).
- Es fehlt eine Bibliothek oder ein Baustein für freies Ablegen in zwei Richtungen. Der Vorschlag mit Reihenfolge und festen Größen kommt ohne aus.

## Datenquellen

- Das Ribbon zählt Tickets in der Prüfspalte und aktive Workflows laufend (`src/renderer/src/composables/use-ribbon-counts.ts`: `board.reviewTickets`, `runs.active`). Beide Widgets brauchen keine neue Abfrage. Die Titel der wartenden Tickets zeigt schon die Seite Feature Backlog (`components/workflow/ReviewList.vue`).
- In der Prüfspalte dieses Projekts lagen beim Clickdummy des Dashboards rund 390 Tickets. Dessen README warnt vor einem „dauerhaft vollen Block, der kaum noch etwas sagt“ und lässt Auswahl und Sortierung offen (`prototype/dashboard/README.md` auf dem Branch des Dashboards).
- Pull Requests lädt erst, wer sie braucht: Seiten rufen `load()` selbst (etwa `components/work-contexts/WorkContextPullRequests.vue`). Ein Widget dafür würde eine Abfrage auslösen oder einen alten Stand zeigen.
- Der Systemmonitor misst nur, solange seine Seite zu sehen ist ([Spec](../../../systemmonitor/spec.md)). Beträge stehen nur in den Kostenansichten ([Spec](../../../kosten/spec.md)).

## Verwandte Vorhaben

- **Projekt-Dashboard**, Pull Request #60, Entwurf, auf dem Branch `worktree-projekt-dashboard` unter `.scratch/projekt-dashboard/`. Wunsch des Nutzers vom 14. Dezember 2026. Entschieden sind dort: erste Ansicht des Ordners, Block „Zur Prüfung“ ohne Amber, „Seit deinem Besuch“. Die Recherche dort empfiehlt umzuformen, mit niedriger Zuversicht: Nutzer anderer Werkzeuge wollen „kleine Zustände an der Liste, kein eigenes Dashboard“.
- **Gespeicherte Ansichten** sind benannte Belegungen der Felder ([Spec](../../../app-rahmen/specs/gespeicherte-anordnungen.md)). Auch „Anordnung“ (Felder) und „Einrichtung“ („Projekt einrichten …“) sind im Glossar vergeben. Der Plan sagt darum „Zusammenstellung“.
- **Arbeitsstand:** Seine Startseite hat eine bewusst feste Folge ([Spec](../../../native-pull-requests/spec.md)).

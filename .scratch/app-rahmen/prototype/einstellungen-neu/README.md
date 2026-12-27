# Clickdummy: Einstellungen neu (app-rahmen/83)

Die neu aufgebaute Seite Einstellungen nach dem Plan [Einstellungen neu](../../specs/einstellungen-neu.md) im echten Fenster der App. Anlass ist die [Critique vom 2026-12-18](../../research/einstellungen-neu/critique-2026-12-18.md).

```sh
npm run clickdummy -- app-rahmen/einstellungen-neu        # Dev-Server mit Neuladen
npm run clickdummy:build -- app-rahmen/einstellungen-neu  # dist/clickdummy.html, öffnet über file:///
```

## Durchklicken

- Die Gliederung links wählt den Abschnitt. Anbieter und Inbox klappen ihre Unterpunkte auf, wenn man sie wählt.
- Das Feld über der Gliederung filtert nach Einstellungen. Ein Treffer springt zur Zeile und markiert sie kurz.
- Strg+, (macOS Cmd+,) öffnet die Seite von überall und setzt den Fokus ins Filterfeld.
- Alles speichert sofort. Das Panel „Prototyp“ zeigt jeden Schreibzugriff.
- Schaltet man unter Anbieter › Vorgaben eine Installation ab, fragt die Seite in einer Zeile darunter. „Abbrechen“ lädt den gespeicherten Stand zurück.
- Mit eingeklappter Seitenleiste (Klick auf das Symbol Einstellungen im Ribbon) oder in einem schmalen Fenster wählt ein Auswahlfeld über dem Titel den Abschnitt.

## Hash-Links

| Hash | Zustand |
|---|---|
| `#allgemein` | Allgemein mit Ribbon (Sichtbarkeit und Reihenfolge) |
| `#dokumente` | Lesedarstellung, Lokale Historie ohne „Übernehmen“, Freigaben mit „Dieser Ordner“ |
| `#anbieter` | Anbieter › Vorgaben, ohne „Speichern“ |
| `#abschalten` | Eine Installation abgeschaltet: Rückfrage in der Zeile |
| `#verbindungen` | Anbieter › Verbindungen und Diagnose |
| `#inbox-nachrichten`, `#inbox-ausfuehrung`, `#inbox-kommunikation`, `#inbox-verbindungen` | Die vier Abschnitte der Inbox |
| `#autopilot`, `#erweiterungen` | Autopilot, Erweiterungen |
| `#workflow`, `#vorlagen` | Workflow › Board, Workflow › Vorlagen (Editor auf der Seite) |
| `#filter`, `#keine-treffer` | Filter „anbieter“ und „zzz“ |
| `#eingeklappt` | Seitenleiste eingeklappt: Auswahlfeld |
| `#raster` | Fenster ohne Einstellungen, zum Ausprobieren von Strg/Cmd+, |
| `&last` | Vierzehn Freigaben externer Bilder |
| `&ohne-tray` | Desktop ohne Tray: „Kein Tray“ an der Zeile Fenster schließen |

## Was echt ist und was erfunden

- **Echt:** das Fenster, Ribbon, Stores, Texte des Katalogs, die Lesedarstellung, der Entwurf der Anbieter (`use-provider-draft.ts`), die Teile der Inbox-Einstellungen, der Reiter Einstellungen des Autopiloten, die Prüfungen der Anbieter und die Liste der Erweiterungen.
- **Neu, als Entwurf zum Umzug nach `src/`:** `Seite.vue`, `Gliederung.vue`, `SettingsRow.vue`, die Abschnitte `Abschnitt*.vue`, `abschnitte.ts` (Modell und Filter) und `einstellungen.css`. Neue Texte stehen in `texte.ts`. Beim Bau ziehen sie in den Katalog.
- **Erfunden:** die Liste der Erweiterungen kommt aus dem Clickdummy erweiterungen/06, weil die Beispieldaten keine haben. Die Freigaben externer Bilder sind erfunden.

## Abweichungen und Lücken

- Der Rahmen blendet die echte Seite und Gliederung aus und hängt den Entwurf per Teleport an ihre Stelle. Am Code der App ändert sich nichts.
- In Inbox › Verbindungen blendet der Clickdummy die Zugriffe per CSS aus, weil sie unter Kommunikation stehen. Beim Bau verliert `InboxConnections.vue` sie. Ebenso färbt CSS „Unbekannt“ in der Diagnose gedämpft statt bernsteinfarben.
- Hinweissätze der echten Prüfungen unter Verbindungen und Diagnose blendet der Clickdummy per CSS aus. Den Hintergrundbetrieb der Inbox zeigt er als eigene Zeile mit „Ordner“ statt „Umgebung“. Beim Bau ändern sich die Komponenten selbst (Entscheidungen 6 und 8).
- Der Reiter „Einstellungen“ der Inbox-Seite führt im Clickdummy zur Gruppe Inbox (abgefangener Klick). Beim Bau tut das die Inbox selbst.
- Die Geltung steht als Wort an einer Zeile, wenn ein Abschnitt beide Geltungen mischt („Standard-Anbieter“ für alle Ordner und für diesen). Gilt eine ganze Unterüberschrift oder ein ganzer Abschnitt nur für diesen Ordner, steht das Wort einmal dort.
- Autopilot zeigt den Reiter des Dialogs mit seinem eigenen Raster (Beschriftung über dem Feld), nicht in Zeilen.
- Workflow › Board und Workflow › Vorlagen zeigen die Teile des Dialogs „Workflow konfigurieren“ auf der Seite (Entscheidung 11). Board speichert kurz nach der letzten Eingabe; eine Vorlage aus einer Datei ebenso, eine eingebaute legt erst ihr Knopf als Datei an. Wer im Feature Backlog „Workflow konfigurieren“ wählt, landet im Clickdummy bei Workflow › Board (abgefangener Dialog). Die Vorlagen nehmen die Breite des alten Dialogs (860 px).
- Die Beispieldaten der Inbox sind dünn: Kommunikation zeigt einen Ladefehler der Rollen, Verbindungen und Diagnose fast nur Kopfzeilen.

## Geprüft

- **Geklickt** (Playwright auf `dist/clickdummy.html`): „Automatisch speichern“ umschalten; Ribbon „Studio nach oben“ (Ribbon links folgt, `settings.set ribbonOrder` im Protokoll); „Letzte Auswahl merken“ bleibt an; Installation abschalten mit „Abbrechen“ (Haken zurück) und mit Bestätigen (bleibt aus, keine Fehlermeldung); Inbox-Grenze „Turns gleichzeitig“ = 5 (`inbox.configure-delivery`); Autopilot „Gleichzeitig“ (`autopilot.save-config`); Filtertreffer „Lesedarstellung“ springt zu Dokumente, Fokus im ersten Feld; Strg+, aus dem Raster öffnet die Seite mit Fokus im Filter; Inbox-Reiter „Einstellungen“ führt zu Inbox › Nachrichten; Spaltentitel im Board geändert (`workflow.save-config`).
- **Nur auf Bildern:** alle Zustände bei 1280 px, Anbieter und Dokumente bei 1030 und 700 px, Anbieter bei 560 px (Zeilen gestapelt), `&last`, `&ohne-tray`, `&lang=en`, Workflow › Board bei 1280 und 1030 px, Workflow › Vorlagen bei 1280 px.

## Runde 3: Critique und Feinschliff (2026-12-18)

Critique mit zwei Agenten: 23/40, 29 Befunde (`../../research/einstellungen-neu/critique-2026-12-18-runde2.md`). Detector: 0 Befunde in den Entwürfen. Behoben und durchgeklickt:

- **Speichern:** eine Frist für alle Abschnitte (`speichern.ts`, 300 ms); wer den Abschnitt verlässt, schreibt sofort (F1, F28). Der Pfad im Workflow gilt beim Verlassen des Feldes oder mit Enter (F26). Eine geänderte eingebaute Vorlage wird zur eigenen Datei, bei der ersten fragt der echte Reiter, ob die übrigen Vorgaben mitkommen (F2).
- **Ungültige Werte:** roter Rahmen, `aria-invalid` und der Bereich als Wort in der Zeile („1 bis 32“); nichts wird geschrieben (F3).
- **Abschalten:** Die Rückfrage steht direkt unter ihrer Zeile (6 statt 195 px), nennt die Installation, der Fokus liegt auf „Abbrechen“, die Zeile sagt bis dahin „Wartet“ (F8).
- **Filter:** rund 60 statt 21 Einträge, mit den Beschriftungen der Zeilen (Tage, Schrift, Tray, Modell, Pfad, Worktree, Turns finden jetzt etwas); Enter öffnet den ersten Treffer, Pfeiltasten gehen durch die Treffer, nach der Wahl ist der Filter leer; ohne Gliederung steht er über dem Auswahlfeld, das „Gruppe › Abschnitt“ zeigt (F6, F7, F20).
- **Form:** Zeilen 44 statt 61 px (Dokumente 1108 statt 1374 px, F17); Autopilot und Workflow in Zeilenform, Haken rechts, Autopilot bleibt in der Spalte (rechter Rand 959 statt 1039 px bei 1030, F4, F5); Vorlagen in der Breite des alten Dialogs am Inhalt (F14); Haken mit Zustandswort bleiben schmal neben der Beschriftung (F19).
- **Geltung:** in gemischten Abschnitten an jeder Unterüberschrift („Alle Ordner“, „Dieser Ordner“), an Zeilen nur beim Paar „Standard-Anbieter“; „Regeln für diesen Ordner“ heißt „Regeln“ mit „Dieser Ordner“ (F9).
- **Kleineres:** „Lesedarstellung zurücksetzen“ zeigt danach „Zurückgesetzt · Rückgängig“ (F27); Bildfreigaben natürlich sortiert (F18); ausgeblendete Ribbon-Bereiche sagen „Ausgeblendet“ (F22); erklärende Tooltips der Dialogteile entfallen (F16); „Ordner gefunden“ in 12 px (F13).
- **Beispieldaten:** Die ausgeblendete echte Seite bekam eine Antwort für den Entwicklungsmodus der Erweiterungen; ihr Fehler hielt die Aktualisierung der ganzen Seite an.

Offen, weil Teil des Plans oder der echten Komponenten: Inbox mit sieben Unterpunkten, drei fast leer (F10); globale Vorlagen in Inbox › Dateien (F9); Desktop-Benachrichtigungen gegen PRODUCT.md (F25); Wörter Vorgabe/Standard (F15), Fachwörter (F24), Pfeile ‹ › der Spalten (F21), Erweiterungen-Zeilen (F23), deaktivierte Knöpfe ohne Grund (F11), Fehlersatz der Kommunikation (F12), doppelt markiertes Ribbon (F29).

## Runde 4 (2026-12-18)

- Die Inbox hat vier Abschnitte: Nachrichten (mit Benachrichtigungen), Ausführung, Kommunikation, Verbindungen und Diagnose (Entscheidung 13). Projekt einrichten und Migration stehen nicht mehr in den Einstellungen; sie gehören in die Inbox selbst, die der Clickdummy nicht zeigt.
- „Austausch und globale Vorlagen“ steht in Allgemein mit „Alle Ordner“ (Entscheidung 14).


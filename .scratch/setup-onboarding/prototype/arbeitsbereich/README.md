# Projekt einrichten

Der [Entwurf zu Ticket 08](../../issues/08-lokaler-arbeitsbereich.md) zeigt den ersten Dialog für das Beispielprojekt **Nordlicht**. Er verwendet `WorkflowDialog`, App-Symbole, Tastenkürzel und Stile der Desktop-App. Die neuen Texte sind deutsch. Alle Namen und Ordner sind Beispieldaten. Der Entwurf startet keine Agenten, schreibt keine Projektdateien und richtet weder Git noch Branchschutz ein.

## Ausprobieren

`npm run clickdummy -- setup-onboarding/arbeitsbereich` startet die Werkbank. Mit `npm run clickdummy:build -- setup-onboarding/arbeitsbereich` entsteht die eigenständig nutzbare Datei `dist/clickdummy.html`.

1. Ändere „Dein lokaler Name“. Nur die persönliche Zeile wechselt. Öffne „Lokale Daten und spätere Verbindungen“.
2. Probiere einen leeren Namen oder einen Schrägstrich. Mit gültigem Namen öffnet „Lokal einrichten“ die simulierte Arbeitskopie. Das Tastenkürzel steht am Knopf.
3. Nutze „Entwurf zurücksetzen“ und brich mit Esc ab. Über „Projekt einrichten …“ kommst du zurück.

| Link im Entwurf | Ansicht |
| --- | --- |
| `#einrichten` | Vorschau für Luis85 |
| `#einrichten&belegt` | Ordner für Luis85 schon vorhanden. Anderen Namen wählen. |
| `#einrichten&last` | Langer Projektname und lange Pfade |
| `#offen` | Arbeitskopie geöffnet |
| `#abbruch` | Ordner unverändert |

Der Projektordner bleibt `main`. Pfad und zulässige Namen orientieren sich an [personal.ts](../../../../src/main/adapters/git-cli/personal.ts). Der Entwurf zeigt wie gewünscht `workspace/<name>`. Die bestehende Git-Anbindung verwendet `workspaces/<name>`. Wie bestehende Zweige erhalten und zugeordnet werden, ist vor der Umsetzung zu klären.

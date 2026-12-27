# Ein Sandbox-Projekt behalten

Was beim Behalten einer Sandbox umzieht, was nicht und was nach einem Absturz liegt. Die Entscheidung steht in [ADR 0048](adr/0048-sandbox-projekte-im-eigenen-ordner.md), der Code in `src/main/sandbox/` (`keep.ts`, `relocate.ts`, `move-pair.ts`, `guard.ts`), die Gründe und Lücken in `src/shared/sandbox/keeping.ts`.

## Was umzieht

Der Nutzer wählt einen Ordner. Die Sandbox zieht mit ihrem Namen hinein (`<Ort>/sandbox-<Kennung>`), der Ordner ihrer Worktrees daneben. Danach ist sie ein gewöhnlicher Ordner: ohne Markierung, ohne Kennzeichen in „Zuletzt geöffnet“, und Minimap löscht sie nie.

Mit ziehen auch die Texte, die der Nutzer schrieb und die nur Minimap hält: alles, was [als Änderung zählt](sandbox-loeschen.md#was-als-änderung-zählt). Ihre Einträge nennen danach den neuen Pfad (`src/main/adapters/app-data/folder-carry.ts`), auch die der Worktrees. Daten und Einstellungen der Erweiterungen zu diesen Pfaden ziehen immer mit, auch was nicht zählt; Pfade innerhalb eines Eintrags schreibt Minimap dort nicht um. Darum gilt die bestätigte Verbindung zu Azure DevOps am neuen Ort nicht mehr: Ihr Eintrag nennt den alten Ordner, und Minimap fragt neu. Der ungespeicherte Text einer Datei wird im neuen Ordner wieder angeboten. Ein nativer Chat mit Entwurf gehört danach zum neuen Ordner, mit seinem Verlauf in Minimap; ob sein Anbieter ihn dort fortsetzt, entscheidet der Anbieter.

Nicht mit ziehen

- geplante Aufträge nativer Sessions. Sie zählen als Änderung, gelten aber nur mit ihrer Session und deren Ordner. Ihre Einträge bleiben unter dem alten Pfad stehen und laufen nicht mehr;
- die Chats der Inbox. Ein Entwurf für einen neuen Chat ist im neuen Ordner wieder da, der Entwurf einer Antwort zieht mit, hat dort aber keinen Chat mehr;

- der Verlauf der Sessions und das Vertrauen: Die Anbieter führen beides unter dem alten Pfad, und Minimap ändert dort nichts ([was bleibt](sandbox-loeschen.md#was-bei-den-anbietern-bleibt));
- Minimaps übrige Daten zum alten Pfad. Sie werden gelöscht wie beim Löschen;
- ein Worktree an einem anderen Ort. Er bleibt dort und kennt danach das neue Repository.

**Verweise mit vollem Pfad in die Sandbox hinein zeigen nach dem Umzug ins Leere**, auch Junctions, ebenso relative Verweise aus ihr heraus. Minimap schreibt sie nicht um: Ob ein Ziel mitziehen soll, weiß nur, wer den Verweis angelegt hat.

## Ablauf

1. Prüfen: Ist es eine Sandbox, ist der Ort frei und brauchbar, arbeitet dort jemand? Eigenes endet nur mit `endOwn`.
2. Am Ort entsteht `.behalten-<Kennung>-<Zufall>`. So zeigt sich, ob Minimap dort schreiben darf.
3. Noch einmal nachsehen, dann beide Ordner umbenennen, oder keinen.
4. Auf einem anderen Laufwerk stattdessen: in den Ordner aus 2 kopieren, Eintrag für Eintrag und Byte für Byte vergleichen, wieder nachsehen, die Kopie an ihren Platz umbenennen, die Quelle in `.loeschen-<Kennung>` umbenennen und ihren Stand mit dem kopierten vergleichen. Schrieb noch jemand hinein, kommt die Quelle zurück und die Kopie geht. Lässt sie sich nicht zurückbenennen, bleiben beide, und `.loeschen-<Kennung>` verliert seine Markierung: So räumt es niemand weg.
5. Den neuen Ort in der Markierung der alten Kopie vermerken (`movedTo`), „Zuletzt geöffnet“, Worktrees verbinden, Texte des Nutzers mitnehmen und die übrigen eigenen Daten löschen, Markierung entfernen, zuletzt die alte Kopie löschen.

Je Datei wechseln alter und neuer Eintrag in einem Schreiben. Scheitert es, oder steht am neuen Pfad schon ein Eintrag, bleibt der alte stehen; das steht im Protokoll und als `data` in `gaps`. Bricht der Umzug vor Schritt 5 ab, bleiben alle Einträge, wie sie sind.

Bis Schritt 4 zu Ende ist, liegt bei jedem Grund die Sandbox vollständig an ihrem Ort. Scheitert etwas in Schritt 5, gilt sie trotzdem als behalten; das Ergebnis nennt es in `gaps`.

## Beim Beenden abbrechen

Während des Umzugs beim Beenden steht in jedem Fenster „Abbrechen“. Der laufende Umzug hört an der nächsten sicheren Stelle auf, so lange ist der Knopf gesperrt; das Beenden ist abgebrochen. Schon verschobene bleiben am neuen Ort. Von der angehaltenen liegt alles noch am alten, und eine halbe Kopie räumt Minimap weg. War sie schon umbenannt, wird ihr Umzug fertig. Mit „Löschen“ beantwortete bleiben liegen, denn gelöscht wird erst nach dem Umzug.

## Nach einem Absturz

| Absturz | Was liegt | Was zu tun ist |
| --- | --- | --- |
| vor dem Umbenennen, auch mitten im Kopieren | Sandbox vollständig; am Ort ein Rest `.behalten-…` | Rest von Hand löschen, Minimap sucht außerhalb seines Ordners nichts |
| zwischen den beiden Umbenennungen | Sandbox am Ort, ihre Worktrees noch im Sandbox-Ordner; Minimap löscht sie nicht | Worktrees nachziehen, `git worktree repair <Ordner>` |
| Kopie an ihrem Platz, Quelle noch da | zwei vollständige Ordner; die Quelle ist weiter eine Sandbox | einen löschen |
| Quelle heißt `.loeschen-…` | Kopie am Ort; den Rest räumt der nächste Start und nimmt mit `movedTo` die Texte des Nutzers noch mit. Fehlt `movedTo`, zählt er erst: Eine geänderte Quelle steht danach als verwaist auf der Startseite | ohne `movedTo` eine von beiden löschen |
| in Schritt 5 | Ordner am Ort, vielleicht noch mit Markierung, die dort nichts bedeutet; Daten zum alten Pfad können übrig sein, ohne alte Kopie auch Texte des Nutzers, die noch nicht umgezogen sind | Ordner öffnen; bei Worktrees `git worktree repair <Ordner>` |

## Grenzen

- Stürzt die App auf einem anderen Laufwerk genau zwischen dem Umbenennen der Quelle und dem Vermerk `movedTo` ab, gibt es eine geänderte Sandbox danach zweimal. Die Texte des Nutzers bleiben bei der alten.
- Wer nach dem Vergleich in Schritt 4 noch über einen offenen Griff in die alte Kopie schreibt, verliert das (macOS, Linux). Windows benennt einen gehaltenen Ordner nicht um. Wen Minimap sonst nicht erkennt, steht unter [Was Minimap nicht erkennt](sandbox-loeschen.md#was-minimap-nicht-erkennt).
- Pipes, Sockets und eingehängte Laufwerke lassen sich nicht kopieren; auf ein anderes Laufwerk bleibt die Sandbox dann (`failed`).
- Rechte und Zeiten gehen nur mit, soweit das Ziel sie kennt. Kann es keine Verweise oder fehlt unter Windows das Recht dazu, bleibt die Sandbox (`denied`).
- Einen Verweis mit vollem Pfad ohne Ziel legt Windows beim Kopieren als Junction an.
- Minimap wartet nicht, bis das Laufwerk seinen Zwischenspeicher geschrieben hat: Ein externes Laufwerk vor dem Abziehen auswerfen.

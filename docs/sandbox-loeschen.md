# Ein Sandbox-Projekt löschen

Was beim Löschen einer Sandbox geht, was bleibt und was Minimap dabei nicht erkennt. Die Entscheidung steht in [ADR 0048](adr/0048-sandbox-projekte-im-eigenen-ordner.md), der Code in `src/main/sandbox/` (`delete.ts`, `guard.ts`, `workers.ts`, `remainders.ts`, `orphans.ts`, `remove-open.ts`), verdrahtet in `src/main/app/sandbox-deletion-parts.ts`.

## Was geht

- der Ordner der Sandbox und `<Sandbox>.worktrees` daneben, samt allem darin. Verknüpfungen und Junctions verschwinden selbst, ihr Ziel behält alles.
- Minimaps eigene Daten zu diesen Pfaden im Benutzerdatenordner. Welche Datei wo einen Ordner nennt und was mit seinen Einträgen geschieht, steht je Datei in `src/main/adapters/app-data/folder-rules.ts`; Dateien, deren Name ein Hash des Pfads ist, in `folder-data.ts` daneben.

Ein Worktree an einem anderen Ort bleibt liegen. Er verliert sein Repository.

Wer solche Daten im Speicher hält und später schreibt (das Register der nativen Chats, das Kostenbuch), vergisst den Ordner zuerst. Sonst entstünde seine Datei beim Beenden neu.

## Was als Änderung zählt

Neben dem, was Git sieht ([ADR 0048](adr/0048-sandbox-projekte-im-eigenen-ordner.md#git)), zählt Text, den der Nutzer schrieb und den nur Minimap hält: ungespeicherter Text im Editor, Entwürfe in der Inbox und in Chats, Notizen aus Reviews, begonnene Antworten und Ähnliches, in der Sandbox und in ihren Worktrees. Welche Datei solchen Text führt und warum eine andere nicht zählt, steht je Datei in `src/main/adapters/app-data/folder-rules.ts`; eine neue Datei ohne Zeile ist ein Typfehler. Wie gezählt wird, steht daneben in `folder-texts.ts`. Lässt sich eine nicht lesen, ist der Stand unbekannt. Einstellungen, Spuren von Minimap selbst und schon gesendete Nachrichten zählen nicht. Nach „Löschen“ geht auch dieser Text.

Auch die Daten der Erweiterungen zählen (`extension-data/<id>/data.json`): je Eintrag unter dem Pfad einmal, wenn darin etwas anderes steht als Leeres. Minimap weiß nicht, was eine Erweiterung ablegt, darum zählt im Zweifel jeder Eintrag. Ausgenommen sind nur Erweiterungen von Minimap, die dort nur ihre eigene Buchführung ablegen (`AUTOMATIC_DATA` in `folder-rules.ts`): die Pull Requests und Azure DevOps (bestätigte Verbindung, Zeit des letzten Abrufs und zu welchem Stand der Nutzer von Hand geänderte Dateien behalten hat). Die gemerkten Antworten sind ohne den Ordner nichts wert: Sie nennen nur Nummer und Revision eines Work Items, und der Text, den der Nutzer behalten wollte, steht in den Dateien des Ordners und zählt dort. Einstellungen der Erweiterungen zählen nicht.

## Was bei den Anbietern bleibt

Minimap liest und ändert diese Daten beim Löschen nicht ([ADR 0028](adr/0028-eigene-eintraege-in-projektdateien-von-agenten.md)). Sie nennen den Pfad der Sandbox weiter:

- **Claude Code:** die Transkripte unter `~/.claude/projects/` und das Vertrauen in den Ordner in `~/.claude.json`.
- **Codex:** die Sitzungen unter `~/.codex/sessions/` und das Vertrauen in `~/.codex/config.toml`.
- **Gemini:** was es in seinem eigenen Datenordner über seine Gespräche führt.

Wer sie loswerden will, löscht sie dort selbst. Jede Sandbox hat einen neuen Namen; altes Vertrauen gilt also nie für eine neue.

## Was von Minimap bleibt

| Bestand | Warum |
| --- | --- |
| `events/`, Protokolle, `diagnostics/` | nur angehängt, laufen von selbst ab |
| `*.corrupt-<Zeit>` | Sicherungen beschädigter Dateien, damit nichts verloren geht |
| `agent-inbox/backups/`, `inbox-history-*.json` | Sicherungen unter zufälligem Namen, ohne Zuordnung zu einem Ordner |
| `inbox-runs/`, `inbox-clients/` | nur Kennungen |
| `outside-file-sync/backups/` | Sicherungen von Importen unter zufälligem Namen, laufen ab |
| `work-contexts.sqlite` | Arbeitsstände gehören dem Nutzer und nicht einem Ordner; eine Zuordnung kann den Pfad nennen |
| `codex/threads/<Konto>/` | der Verlauf der Codex-Chats in Minimap; Format und Dateien gehören Codex |
| `interaction-packages/` | eingefrorene Seiten je Frage, ohne Pfad |
| `checkout-writers/` | Belege laufender Prozesse, räumen sich selbst auf |
| `started-from.json`, `automatic-sessions.json`, `direct-aliases.json`, `session-accounts.json`, `interaction-links.json`, `interaction-pins.json` | nur Kennungen von Sessions und Fragen |

## Wann Minimap nicht löscht

Minimap beendet nur, was es in diesem Lauf der App nachweislich selbst gestartet hat: Shells, direkte Terminals, Chats und Sessions im Hintergrund, deren Start es sich gemerkt hat. Alles andere gilt als fremd, und die Sandbox bleibt. Das trifft auch

- eine Session aus einem früheren Lauf der App,
- eine Session, die der Nutzer mit `claude --bg` oder in einer Shell von Minimap gestartet hat,
- jede Session, deren Ordner die Liste nicht nennt, auch wenn sie woanders arbeitet,
- den Fall, dass sich die Liste eines Anbieters nicht lesen lässt: Zeitüberschreitung, Fehler, unlesbare Einträge, eine zu alte Fassung.

Fehlt Claude Code sicher, zählt es als Anbieter ohne Sessions; sonst könnte niemand löschen, der nur Codex benutzt. Sicher heißt: Unter Windows liegt in keinem Ordner aus dem PATH und nicht in `~/.local/bin` etwas mit dem Namen `claude`; unter macOS und Linux sagt die Login-Shell ausdrücklich, dass sie `claude` nicht kennt. Ist etwas da, das nicht startet, oder scheitert die Suche, bleibt die Sandbox. Dasselbe gilt, wenn der Nutzer für Claude Code ein eigenes Programm gewählt hat: Es kann überall liegen. Gemini nennt ohne sein Programm keine Sessions.

Behält Minimap die Sandbox gerade ([Ablauf](sandbox-behalten.md)), löscht es sie nicht (`busy`) und merkt sich das nicht in der Markierung.

## Beim Beenden der App

Der Code steht in `src/main/sandbox/at-quit.ts`, die Rückfrage in `src/main/quit/`, verdrahtet in `src/main/app/sandbox-quit-parts.ts`. Ein Fenster zu schließen löscht nichts. Der Neustart nach einer Änderung an den Erweiterungen fragt nicht nach Sandboxes und löscht keine.

Minimap sieht nach, wenn eine Sandbox in „Zuletzt geöffnet“ steht, verwaist ist oder in diesem Lauf angelegt wurde. Nach verwaisten fragt es nicht: Sie warten weiter auf der Startseite, bis der Nutzer sie öffnet, behält oder löscht; eine inzwischen unveränderte geht still. Hält diese Instanz die Sperre `sandboxes.lock` nicht, fragt sie nach keiner und löscht nichts.

| Beenden | unverändert | geändert oder Stand unbekannt | eigene Arbeit läuft | fremde Session |
| --- | --- | --- | --- | --- |
| mit bereitem Fenster, auch der Startseite | geht still | Rückfrage | Rückfrage | bleibt |
| ohne bereites Fenster oder mit dem Dialog des Systems | geht still | bleibt | bleibt | bleibt |
| Abmelden von Windows (`session-end`) | geht still, wenn kein Fenster offen ist | bleibt | bleibt | bleibt |

Was bleibt, findet der nächste Start. Hielt Fremdes das Löschen auf, steht das in der Markierung (`foreign-writer`), und die Sandbox heißt dann „Nicht gelöscht“. Eine, über die der Nutzer nicht entscheiden konnte, etwa ohne bereites Fenster, heißt „Verwaist“.

Ohne Zusage löscht Minimap nur mit `removeUnchanged` und nie, was in der Rückfrage stand, auch wenn die Arbeit darin inzwischen geendet hat. Der Blick auf alle Sandboxes hat 4 Sekunden; was bis dahin offen ist, gilt als geändert. Fehlt die Liste selbst, geht nichts.

Gelöscht wird, nachdem die Terminals geendet haben, alle Sandboxes nebeneinander und mit 8 Sekunden Frist, unter den 10 Sekunden des Schritts. „Behalten …“ wählt den Ordner, bevor etwas endet, und verschiebt vor den Schritten des Beendens ohne diese Frist. Bricht der Nutzer die Wahl oder den Umzug ab oder scheitert einer, läuft die App weiter, und nichts wird gelöscht ([Umzug abbrechen](sandbox-behalten.md#beim-beenden-abbrechen)).

Unter Windows lässt sich ein Ordner nur umbenennen, wenn niemand ihn hält. Jeder Wächter auf einen Ordner einer Umgebung muss darum mit ihrem Fenster enden, sonst bleibt die Sandbox (`busy`).

## Jederzeit löschen

„Sandbox löschen …“ steht im Ordnerumschalter im Fenster einer Sandbox und an ihrer Karte auf der Startseite; eine verwaiste hat dort „Löschen“. Der Code steht in `src/main/sandbox/remove-open.ts`, verdrahtet in `src/main/app/sandbox-removal-parts.ts`. Ein Fenster darf nur die Sandbox nennen, die es zeigt, die Startseite nur eine aus „Zuletzt geöffnet“ oder eine verwaiste. Beide gehen über `sandbox.remove`. In einer verwaisten ist nichts offen: Ihre Rückfrage nennt nur Änderungen und Worktrees; liest ihre Karte sie noch, steht dort „Wird geprüft …“, und nur „Abbrechen“ geht. Nach der Zustimmung folgt gleich Schritt 5. Schließt sich die Karte oder öffnet jemand die Sandbox, geht die Frage zu.

1. **Rückfrage.** Sie steht immer und sofort da, mit dem Namen. Änderungen, Worktrees und eigene Arbeit fragt sie erst danach ab und füllt sich mit jeder Antwort; bis alle da sind, steht dort „Wird geprüft …“, und nur „Abbrechen“ geht. Eine Antwort nach dem Abbrechen zählt nicht mehr. Mit eigener Arbeit heißt der Knopf „Stoppen und löschen“, ebenso, wenn sie sich binnen 4 Sekunden nicht feststellen lässt („Sessions unbekannt“). Arbeitet dort Fremdes, lässt sich eine Liste nicht lesen oder hält diese Instanz die Sperre `sandboxes.lock` nicht, schließt sich die Frage, und der Grund steht da.
2. **Noch einmal nach Fremdem sehen.** Ist etwas da, bleibt alles offen und nichts endet.
3. **Ungespeichertes.** Jedes Fenster der Sandbox und ihrer Worktrees fragt wie beim Schließen. Ein Nein beendet den Vorgang ohne Meldung.
4. **Fenster zu.** Aus dem Fenster der Sandbox kommt zuerst die Startseite, sonst endete mit dem letzten Fenster die App. Ab hier heißt die Karte „Wird gelöscht …“, und jedes Öffnen wartet.
5. **Löschen** mit dem Baustein von oben, samt Änderungen. Ein direktes Terminal endet mit seinem Fenster; bis es aus der Liste seines Anbieters verschwindet, wartet Minimap höchstens 5 Sekunden. Ohne ein solches Terminal wartet es nicht. Derselbe Blick, der Fremdes ausschließt, nennt auch, was zu beenden ist. Lief nichts, genügt er; nach dem Beenden eigener Arbeit sieht Minimap noch einmal nach Fremdem. Jeder Blick fragt alle Anbieter und dauert gut zwei Sekunden. Wer gleichzeitig fragt, etwa für mehrere Sandboxes beim Beenden, teilt sich eine Abfrage (`gathered.ts`); sie beginnt immer erst nach der Frage.

Verweigert der Baustein nach Schritt 4, gehen die geschlossenen Fenster wieder auf, und das der Sandbox nennt den Grund. So auch bei `busy`: Ob ein Programm den Ordner hält, zeigt erst das Umbenennen, und dafür müssen die Fenster schon zu sein. Eigene Sessions können dann schon beendet sein. Endet die App dabei, bricht das Löschen an der nächsten sicheren Stelle ab wie beim Aufräumen, und kein Fenster geht mehr auf.

## Löschen ohne Rückfrage

Wer ohne Rückfrage löscht, ruft `removeUnchanged` auf statt `remove`. Die Schritte sind dieselben, nur die Bedingungen strenger (`DeletionPolicy` in `delete.ts`). Minimap beendet dabei nichts: Läuft dort eine eigene Session, eine Shell oder ist ein Fenster offen, bleibt die Sandbox (`running`). Direkt vor dem Umbenennen zählt es die Änderungen noch einmal, und nach dem Umbenennen in `.loeschen-<Kennung>` ein letztes Mal: Was dazwischen gespeichert wurde, fällt so auf. Gibt es Änderungen, lässt sich der Stand nicht lesen oder reicht die Zeit nicht, bleibt alles liegen oder kommt an seinen Platz zurück (`changed`). Lässt es sich nicht zurückbenennen, etwa weil ein Programm den Ordner hält, bleibt `.loeschen-<Kennung>` mit seiner Markierung liegen, ohne Vermerk, dass das Löschen feststeht: Der nächste Start zählt und bringt die Sandbox zurück ([Schritt 5](#aufräumen-beim-start)). `running` und `changed` sind kein gescheitertes Löschen, darum steht es nicht als `notDeleted` in der Markierung.

Bricht jemand dieses Löschen ab, etwa weil der Nutzer die Sandbox gerade öffnet, notiert Minimap das ebenso wenig.

Bevor die erste Datei verschwindet, steht in der Markierung, dass das Löschen feststeht (`deletionSettledAt`, `settled.ts`): ohne Rückfrage nach dem letzten Zählen, mit Zustimmung schon vor dem Umbenennen. Endet die App dazwischen, weiß der nächste Start so, ob er einen Rest zu Ende bringen darf oder erst zählen muss. Der Vermerk gilt nur für dieses eine Löschen: Scheitert es, verschwindet er, und jedes Löschen ohne Rückfrage und jedes Behalten nimmt zuerst weg, was ein Absturz stehen ließ. Lässt er sich nicht schreiben oder nicht wegnehmen, löscht Minimap nicht (`failed`). Liegt die Sandbox dann schon in `.loeschen-<Kennung>` und kommt nicht zurück, nimmt Minimap den Vermerk dort weg. Nur wenn auch das nicht sicher gelingt, entfernt es die Markierung: So räumt niemand den Ordner weg, er kommt aber auch nicht von selbst zurück.

## Aufräumen beim Start

Nach dem ersten Fenster sieht Minimap die Sandboxes seines Profils durch (`createSandboxOrphans`), ohne dass etwas darauf wartet. Fehler stehen nur im Protokoll. Der fensterlose Betrieb räumt nicht auf.

1. **Sperre.** Minimap nimmt die Sperre `sandboxes.lock` im Benutzerdatenordner (`src/main/adapters/app-data/instance-lock.ts`) und hält sie, bis die App endet. Nach einem Absturz gibt das System sie frei. Hält eine andere Instanz sie, räumt diese hier nichts auf.
2. **Benutzt.** Was dieser Lauf anlegt oder öffnet, bleibt unberührt, auch ein halber Ordner `.anlegen-<Kennung>`. Geöffnet ist eine Sandbox auch, wenn nur ein Ordner darin oder einer ihrer Worktrees in `<Sandbox>.worktrees` offen ist.
3. **Ansehen.** Geänderte Sandboxes und solche mit unbekanntem Stand sind verwaist und stehen sofort zuerst in „Zuletzt geöffnet“.
4. **Löschen.** Unveränderte gehen still, wie im vorigen Abschnitt. Gelingt das nicht, sind auch sie verwaist.
5. **Reste.** Zuletzt kommen `.loeschen-<Kennung>` und `.anlegen-<Kennung>` aus früheren Läufen. Ein `.loeschen-<Kennung>` geht ohne Zählen, wenn sein Löschen feststand, wenn nur noch die leere Hülle da ist oder wenn es die alte Kopie einer behaltenen ist (`movedTo`). Sonst zählt Minimap dort nach, auch bei Resten einer älteren Fassung: Unverändertes geht. Bei Änderungen, unbekanntem Stand oder wenn die Worktrees noch am alten Ort liegen, kommt die Sandbox samt Worktrees an ihren Platz zurück und steht gleich als verwaist auf der Startseite. Geht das nicht, bleibt sie liegen, und der nächste Start versucht es wieder. Die leere Hülle geht nur, wenn keine Worktrees mehr daneben liegen, weder in `.loeschen-<Kennung>.worktrees` noch in `sandbox-<Kennung>.worktrees`: Ein Löschen entfernt sie zuerst, also hat dann jemand anderes die Hülle geleert, und beides bleibt liegen. Gibt es wieder eine `sandbox-<Kennung>`, gehören die Worktrees an ihrem Namen ihr und bleiben, die Hülle geht.

Öffnet der Nutzer eine Sandbox oder einen Ordner von ihr, an der Schritt 4 gerade arbeitet, gibt das Löschen auf, und das Fenster geht auf. War es schon zu weit, wartet das Öffnen auf das Ende; dann verschwindet die Karte, ohne Meldung.

Eine verwaiste heißt „Nicht gelöscht“, wenn `notDeleted` in der Markierung steht; daneben steht kurz der Grund von damals. Arbeitet dort jetzt vielleicht jemand, ersetzt „Vielleicht in Benutzung“ den Grund `foreign-writer`. „Behalten …“ und „Löschen“ nehmen nur Pfade an, die das Aufräumen selbst gefunden hat. Beim Beenden bricht Minimap das Aufräumen ab und wartet nur auf ein begonnenes Löschen oder Verschieben.

## Was Minimap nicht erkennt

| Wer schreibt | Windows | macOS und Linux |
| --- | --- | --- |
| Codex oder Ollama, außerhalb von Minimap gestartet | nicht erkannt | nicht erkannt |
| Claude Code, das von einem Ort läuft, an dem Minimap es nicht findet, oder dessen Programm schon entfernt ist | nicht erkannt | nicht erkannt |
| Gemini, wenn seine Liste einen Fehler verschweigt | nicht erkannt | nicht erkannt |
| Editor, Terminal, Dev-Server des Nutzers | nur, wenn das Programm den Ordner hält: Dann scheitert das Umbenennen (`busy`) | nicht erkannt |
| eine Shell von Minimap, die der Nutzer aus einem anderen Ordner hierher gewechselt hat | wie oben | nicht erkannt |

Für diese Fälle gibt es kein verlässliches Signal: Die Prozessliste nennt keinen Arbeitsordner. Minimap rät nicht. Eine selbst gestartete Session im Hintergrund, die später jemand außerhalb weckt, zählt weiter als eigene.

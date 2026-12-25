# 54: Ein Auflöser vom Aufrufer zu den Diensten seiner Umgebung, mit Rezept

**What to build:** Der Handler einer Operation bekommt die Dienste der Umgebung seines Aufrufers aus einem einzigen Auflöser, nicht aus einem Fenster; das Rezept für eine neue Operation beschreibt den Weg, den jede Gruppe der übrigen Bereiche geht.

**Type:** task

**Blocked by:** workflow-board/67, 43, 47, 65

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 76, 80, 97, 107, 199, 217, 278

**Anforderungen:** A1, A2, A4

Die Erhebungen unter `.scratch/architecture/research/einordnung/` zeigen: Kein Eintrag des Fenstervertrags nimmt die Umgebung als Argument, alle lesen sie aus dem rufenden Fenster. Stand nach Pull Request #351: Die Handler der Kern-Erweiterungen findet das Tor schon je Umgebung (`handlerFor(operation, environment)` in `src/main/agent-api/contributed-operations.ts`); die Handler des Kerns bekommen ihre Teile einmal aus der Fabrik (`AgentApiHandlerParts` in `src/main/agent-api/handlers.ts`), ohne Umgebung. Das Rezept `docs/howto/neue-operation-der-agenten-api.md` hat #351 um die Operationen der Kern-Erweiterungen ergänzt; dieses Ticket schreibt es fort.

Die Art `device` kommt erst mit agenten-zugriff/49 dazu. Der Aufruf eines Geräts nimmt seine Umgebung aus der Session oder dem Projekt seiner Eingabe (E199); jenes Ticket baut das am Tor.

## Abnahmekriterien

- [ ] Ein Auflöser liefert zu einem Aufrufer (`owner`, `external`, `minimap-agent`) die Dienste seiner Umgebung oder einen geschlossenen Grund; die drei Operationen aus workflow-board/67 nutzen ihn. Der Auflöser nimmt die Umgebung als Wert entgegen und liest sie nicht selbst aus dem Aufrufer: Für `device` bestimmt das Tor sie je Aufruf aus der Session oder dem Projekt der Eingabe (E199, 49). Für einen Aufruf der Art `plugin` ohne Anfrage nimmt er die Umgebung, die der Aufruf nennt, und liefert ihre Dienste nur, wenn sie offen ist und die Erweiterung für sie an ist. Einem Aufrufer ohne Umgebung (`owner` auf der Startseite, `plugin` ohne genannte Umgebung) liefert er nur, was profilweit ist (E217).
  - Prüfung: standard · Unit-Test je Art von Aufrufer; Test: kein Handler der drei Operationen liest ein Fenster; Test: `plugin` mit Umgebung, ohne Umgebung und mit einer nicht offenen Umgebung; Test: `owner` ohne Umgebung · manual
- [ ] Ein Dienst, der heute beim ersten Aufruf aus einem Fenster entsteht, entsteht über den Auflöser auch ohne Fenster und endet mit seiner Umgebung, nicht mit einem Fenster.
  - Prüfung: critical · Test im Zusammenbau: Umgebung ohne Fenster öffnen, Dienst rufen, Umgebung schließen, kein Dienst bleibt · manual
- [ ] `docs/howto/neue-operation-der-agenten-api.md` beschreibt den Weg für einen Eintrag des Fenstervertrags: Operation definieren, Handler mit Auflöser, Route des Fensters auf denselben Handler, Tests ohne Fenster und je Art von Aufrufer, Strom statt Ereignis.
  - Prüfung: standard · Dokument im Diff; der Regeltest der Dokumente läuft · manual
- [ ] Das Rezept nennt, welche Dateien mehrere Gruppen eines Bereichs teilen (Vertrag des Bereichs, Routen, Liste der Operationen), damit Gruppen eines Bereichs nacheinander gebaut werden.
  - Prüfung: review · Abschnitt im Rezept · manual
- [ ] Ein Feld, das Text oder `null` nimmt, bleibt in der CLI ein Flag mit einfachem Text, für jede Operation nach einer Regel im CLI-Gesicht, nicht je Operation: `--feature checkout` ist der Text „checkout“, und `null` gibt ein Aufrufer mit dem JSON-Argument. Hilfe und Beispiel nennen beides.
  - Prüfung: standard · Unit-Test von `src/shared/agent-api/cli-face.ts` mit Text, mit dem Wort `null` als Text, mit dem JSON-Argument und ohne das Feld; die bestehenden Tests der CLI laufen unverändert · manual

## Comments

- 2026-12-25 (Art-Director, E278): [65](65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md) ist neuer Blocker. Es baut die eine Regel zu Minimaps Datenordner und ihren Satz im Rezept; so liegt sie vor jeder Gruppe, die Dateien anfasst. Die Kriterien bleiben unverändert.
- 2026-12-25 (Prüfung der Einordnung von #284): Letztes Kriterium neu. `toJsonSchema` macht aus einem Feld mit Text oder `null` ein `anyOf`; `flagOf` erkennt darin keinen Text und liest das Flag als JSON, `--feature checkout` wäre `invalid-input`. Heute trägt keine Operation so ein Feld, die Gruppen des Fenstervertrags bringen viele (als erste workflow-board/72 und releases/15). Alle warten auf dieses Ticket, darum steht die Regel hier. Am Hypothesentest (E97) ändert sie nichts: Dessen drei Operationen brauchen sie nicht.

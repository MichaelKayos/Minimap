# 48: Features in Epics gruppieren

**What to build:** Das Workflow-Board kann Features zu Epics zusammenfassen: die Feature-Übersicht zeigt sie gruppiert und einklappbar, die Ordner unter `.scratch/` bleiben flach.

**Type:** task

**Status:** needs-triage

## Hintergrund

Im Spiel-Repo (`yet-another-game`) lagen 43 Feature-Ordner unter `.scratch/`, viele davon klein oder nur Teil eines größeren Ganzen (Farm, Welt, Charaktere, Geschichte, Zuschauer und Steuerung, Darstellung, Plattform). Eine Gruppierung in sieben Gruppen machte die Feature-Landkarte sofort lesbar: Arbeitsstand, Warteschlange und Abhängigkeiten pro Gruppe statt pro Ordner.

Dort wurde die Gruppe zuerst als Zwischenordner (`.scratch/<gruppe>/<feature>/issues/`) gebaut. Das passt nicht zum Tracker-Format: Minimap und `docs/agents/issue-tracker.md` kennen nur Feature → Tickets. Am Ende wurden die Gruppen selbst zu Features, und die früheren Features wurden zu „Bereichen“ darin (`areas/`, `specs/`, ein gemeinsamer `issues/`-Ordner). Das kostet die feine Zuordnung: Aus dem Board lässt sich nicht mehr sehen, zu welchem Teil ein Ticket gehört, und Tickets mussten umnummeriert werden.

Gewünscht ist die Gruppierung als Ansicht, nicht als Ordnerebene: Features bleiben so, wie der Tracker sie kennt, und das Board fasst sie zu **Epics** zusammen, wo man das möchte.

## Vorschlag

Offene Punkte stehen unten. Als Ausgangspunkt:

- **Zuordnung am Feature.** Ein Feature trägt in der Frontmatter seiner `spec.md` eine optionale Zeile `epic: "farm-and-economy"` (doppelt in Anführungszeichen, wie `title` und `description`). Die Zuordnung wandert mit dem Feature, der Ordner bleibt, wo er ist. Ohne die Zeile liegt das Feature unter „Ohne Epic“, und alles verhält sich wie heute.
- **Stammdaten des Epics.** Titel, Beschreibung, Farbe und Reihenfolge stehen im Repo, damit das Team sie teilt, zum Beispiel unter `epics` in `.minimap/workflow.json`: `{ "id": "farm-and-economy", "title": "Farm und Wirtschaft", "description": "…" }`. Ein Epic ohne Eintrag wird mit seiner ID als Namen gezeigt und mit einem Hinweis markiert.
- **Feature-Übersicht.** Die Übersicht zeigt je Epic einen einklappbaren Kopf mit Titel, Beschreibung und Zählern (offene Tickets, was dich braucht, geschlossene), darunter die Feature-Karten. Der eingeklappte Zustand wird je Umgebung gemerkt. Die Listenansicht (`24`) und die Suche (`10`) kennen Epics ebenfalls: Eine Suche nach dem Epic-Titel findet seine Features.
- **Zuweisen.** Im Dialog „Feature bearbeiten“ (`18`) und beim Anlegen eines Features (`05`) lässt sich das Epic wählen oder neu anlegen. Hat ein Feature noch keine `spec.md`, legt das Board sie an, wie beim Anlegen eines Features.
- **Epic-Ansicht (zweite Stufe).** Ein Klick auf den Kopf öffnet ein Board über alle Tickets der Features des Epics, mit dem Feature als Filter oder Beschriftung auf der Karte. Das darf in ein eigenes Ticket, wenn es den Umfang sprengt.

Nicht gewollt: ein Zwischenordner im Dateisystem, Tickets, die direkt an einem Epic hängen, verschachtelte Epics, ein eigenes Statuswort für Epics. `**Blocked by:**` ändert sich nicht: Es nennt weiter Tickets, auch über Epic-Grenzen (`sessions/28`).

## Offene Fragen

- **Wo steht die Zuordnung?** Vorschlag oben: `epic:` in der `spec.md` des Features. Alternative: nur in `.minimap/workflow.json` (`epics[].features: ["pets", "quests"]`), dann braucht kein Feature eine `spec.md`, aber ein umbenannter Ordner bricht die Zuordnung. Im Spiel-Repo hat jedes Feature eine Beschreibungsdatei, aber nicht alle eine `spec.md`; das spricht für eine Lösung, die beides lesen kann, mit klarer Vorrangregel.
- **Name.** `GLOSSARY.md` führt „Epic“ unter *Avoid* beim Eintrag Feature. Entweder bleibt „Epic“ als Begriff und der Eintrag wird geändert, oder wir wählen einen deutschen Namen („Themenfeld“, „Gruppe“) und „Epic“ bleibt nur das englische Wort. Ein Epic ist kein Bereich (siehe *Bereich* in diesem Repo, das die Features selbst so nennt): hier prüfen, ob sich beides sauber trennen lässt.
- **Sessions-Reiter.** Soll er Features unter ihrem Epic zeigen (Ebene mehr) oder unverändert bleiben?
- **„Was dich braucht“** (`33`): Zählt der Epic-Kopf mit, und führt ein Klick zum ersten Ticket, das dich braucht?
- **Einstellen** (`16`): Was passiert mit einem Epic, dessen Features alle eingestellt sind? Vorschlag: Es zeigt sich unter den eingestellten Features und verschwindet aus der offenen Übersicht, ohne eigenen Zustand.
- **Epic-Zustand ohne Features.** Ein Epic in `workflow.json`, dem kein Feature mehr zugeordnet ist, wird nicht gezeigt (oder grau); zu klären.

## Abnahmekriterien

- [ ] Eine Entscheidung zu den offenen Fragen steht in diesem Ticket unter `## Comments` oder in einer Spezifikation unter `specs/`, bevor gebaut wird (Triage zu `ready-for-agent`).
- [ ] Ein Feature mit `epic: "<id>"` in der Frontmatter seiner `spec.md` erscheint in der Feature-Übersicht unter diesem Epic; ein Feature ohne die Zeile erscheint unter „Ohne Epic“. In einem Repo ganz ohne Epics sieht die Übersicht aus wie heute.
- [ ] Der Epic-Kopf zeigt Titel, Beschreibung und die Zähler offener und geschlossener Tickets sowie dessen, was dich braucht. Der Status ist auch als Wort lesbar, nie nur als Farbe. Der Kopf lässt sich ein- und ausklappen, der Zustand bleibt je Umgebung erhalten.
- [ ] Epic-Titel, -Beschreibung und -Reihenfolge werden aus `.minimap/workflow.json` gelesen und beim Schreiben unverändert zurückgeschrieben, auch Schlüssel, die die App nicht kennt. Ungültige Einträge fallen auf die Vorgabe zurück, wie die übrigen Schlüssel der Datei.
- [ ] Im Dialog „Feature bearbeiten“ und beim Anlegen eines Features lässt sich ein Epic wählen, ändern, entfernen und neu anlegen. Das Board ändert nur die Zeile `epic:` und lässt `title`, `description` und den Rest der Datei unverändert. Ein Feature ohne `spec.md` bekommt dabei eine mit Titel und Beschreibung.
- [ ] Die Listenansicht und die Feature-Suche kennen Epics. Eine Suche nach dem Titel eines Epics zeigt seine Features.
- [ ] Ein Feature mit einer unbekannten Epic-ID wird unter dieser ID mit einem Hinweis gezeigt, nicht unterschlagen und nicht still unter „Ohne Epic“.
- [ ] Beide Zuordnungsorte, soweit gewählt, haben eine feste Vorrangregel, die in `docs/agents/issue-tracker.md` steht. Verschieben oder Umbenennen eines Feature-Ordners ändert seine Zuordnung nicht, wenn sie in der `spec.md` steht.
- [ ] `docs/agents/issue-tracker.md` beschreibt `epic:` und den Epic-Eintrag in `workflow.json`. `GLOSSARY.md` führt den Begriff und widerspricht sich nicht mehr bei „Epic“. Die eingebauten Anleitungen unter `src/shared/setup/content/` und die Startvorlagen (`feature-klaeren`, `idee-zu-feature`) nennen Epics, wo sie Features anlegen.
- [ ] Ein Test mit einem Repo-Muster wie dem Spiel-Repo (viele kleine Features, sieben Epics, ein Feature ohne `spec.md`) zeigt die Gruppierung und bleibt grün unter `npm run check`. Die Prüfung der Oberfläche auf beiden Systemen geht als eigenes Ticket an einen Menschen (`ready-for-human`).

## Comments

# Leitstand eines großen Vorhabens

Der **Leitstand** (`GLOSSARY.md`) sagt auf einer Seite, wo ein Vorhaben steht, wo es hakt und was zu entscheiden ist. `npm run leitstand` baut ihn aus Laufdateien, als Seite für ein Artefakt oder den Browser und als PDF für einen Bericht. Das Werkzeug braucht Node, Git, den Klon und einmal `npm ci`: keine laufende Minimap, kein GitHub, kein Netz. Für das PDF muss Chrome, Edge oder Chromium auf dem Rechner sein (eigener Pfad in `MINIMAP_DIAGRAM_BROWSER`); ohne ihn entsteht nur die Seite.

Der Skill `factory` nutzt es für seine Läufe. Es geht auch ohne ihn.

## Aufbau

| Was | Wo |
| --- | --- |
| Inhalt | `lauf.json`, dazu je Fachbereich höchstens eine Datei auf seinem Branch. Felder: [run-files.md](../../.claude/skills/factory/run-files.md), Schemas: `scripts/leitstand/schema.ts` |
| Beschriftungen | nur `scripts/leitstand/beschriftung.ts` |
| Lesen und Schreiben | `dateien.ts`, `git.ts`, `json.ts` |
| Rechnen | `rechnen.ts` (Stufen, Fortschritt, Warnungen), `befunde.ts` (offene Befunde und Widersprüche), `fragen.ts` (Fragen und ihre Kennungen), `vereinen.ts` (Teile aus mehreren Dateien), `feldnamen.ts` (falsch benannte Felder), `zaehlen.ts` (Zahlen aus Tickets), `eintragen.ts` (schreibt sie nach `lauf.json`) |
| Ändern | `aendern.ts` (eine Tabelle der Felder je Befehl), `antworten.ts` (Klicks des Nutzers) |
| Ausgabe | `seite.ts`, `seite-stil.ts`, `seite-skript.mjs`, `text.ts`, `bauen.ts` (Seite und PDF) |

Ein neues Feld steht im Schema, in der Tabelle seines Befehls und dort, wo es erscheint. `lauf.json` wird streng gelesen: Ein Fehler nennt Datei, Feld und was dort stehen soll. Die Datei eines Fachbereichs verliert nur den kaputten Teil; er steht als Warnung auf der Seite. Unbekannte Felder sind erlaubt; heißt eines fast wie eine bekannte Liste (`fragen`, `finding`) oder in einem Befund oder einer Frage wie die Option statt wie das Feld (`schwere` statt `severity`), melden es Seite und `pruefen`.

## Eigenes Vorhaben ohne Factory

```sh
npm run leitstand -- neu .scratch/kasse/factory/lauf.json --titel "Kasse" --ziel "Bestellungen laufen ohne Netz."
npm run leitstand -- strang kasse --titel "Kasse" --nutzen "Verkaufen geht immer."
npm run leitstand -- meilenstein kasse/1 --titel "Ohne Netz bestellen" --gesamt 12 --gebaut 3
npm run leitstand -- kurz --schlagzeile "Drei von zwölf Tickets sind gebaut." --wo "Bestellen geht ohne Netz." --hakt "Der Drucker fehlt."
npm run leitstand -- bauen ../leitstand
```

Mehr braucht es nicht: Fragen, Kosten, Pakete und Fachbereiche sind freiwillig, und ein Abschnitt ohne Inhalt fehlt auf der Seite. Liegt genau eine `lauf.json` unter `.scratch/*/factory/`, findet das Werkzeug sie; sonst nennt sie `--lauf <datei>`.

## Befehle

`npm run leitstand -- hilfe` nennt alle, `<befehl> --hilfe` die Optionen. Mehrere Änderungen gehen in einem Aufruf, Anführungszeichen bleiben dabei erhalten; Felder heißen wie die Optionen (`aendern --hilfe` nennt alle):

```sh
npm run leitstand -- aendern <<'EOF'
{
  "kurz": { "schlagzeile": "Die Kasse läuft ohne Netz.", "wo": ["12 von 40 Tickets."], "hakt": [] },
  "frage": [{ "id": "dauer", "text": "Wie lange bleiben Bestellungen?", "empfehlung": "30 Tage", "haelt-auf": "zwei Tickets" }],
  "geschafft": ["Bestellen ohne Netz ist fertig."]
}
EOF
```

Ist eine Angabe falsch, bleibt `lauf.json` ganz, wie sie war. Zwei Befehle zugleich kommen nacheinander dran. Nummern von Meilensteinen meinen den Stand vor dem Aufruf; `--zuerst` und `--nach <id>` ordnen um.

`befund` führt einen Befund, den kein Fachbereich führt. Eine Kennung gilt zusammen mit ihrem Paket, und geschlossen ist ein Befund erst, wenn ihn jede Datei erledigt nennt, die seine Schwere kennt oder unter der Kennung etwas anderes beschreibt; Widersprüche nennt `pruefen`. Führt `lauf.json` eine Kennung in mehreren Paketen, sagt `--paket`, welcher Befund gemeint ist. `vorhaben --veraltet-nach 24` ändert, ab wann ein Stand als alt gilt. Ohne Tickets setzt `strang kasse --metriken '{"ready":3,"criteria":{"done":4,"total":90}}'` die Zahlenfelder eines Strangs von Hand.

## Zahlen aus Tickets

Wie groß ein Pull Request ist, sagt der Balken allein nicht. Darum steht je Strang daneben: Tickets, gebaut, belegt, offen, jetzt baubar, abgehakte Kriterien und eine Tabelle je Meilenstein. `zaehlen` rechnet das aus den Tickets, vorher `git fetch`. In einem flachen Klon, wie ihn Cloud-Sitzungen haben, fehlen die Merges: Dort bricht `zaehlen` ab, bis `git fetch --unshallow` gelaufen ist, und `bauen` und `pruefen` warnen.

```sh
npm run leitstand -- vorhaben --stand origin/pr-12/stand --haupt origin/main
npm run leitstand -- meilenstein kasse/1 --tickets kasse/04,kasse/05
npm run leitstand -- strang lager --stand origin/pr-13/stand --tickets lager/01,lager/02
npm run leitstand -- zaehlen
```

- **Woher:** Ein Meilenstein nennt seine Tickets, oder der Strang alle auf einmal. Jeder Strang und jeder Meilenstein kann einen eigenen Stand-Branch haben; sonst gilt der des Strangs, dann der des Vorhabens. Tragen zwei Tickets eines Bereichs dieselbe Nummer, nennt die Laufdatei den Dateinamen: `kasse/04-bon-drucken`. Nennt sie beide, zählt jedes für sich, und ein Merge oder Paket muss den ganzen Namen tragen (`kasse/04-bon-drucken gemergt`); eines, das nur die Nummer nennt, meldet `zaehlen`. Jedes Ticket steht nur an einer Stelle; `zaehlen` nennt die anderen.
- **Gebaut** ist ein Ticket mit einem Merge auf dem Stand-Branch, dessen Betreff mit ihm beginnt (`kasse/04 gemergt`) oder dessen Branch so heißt (`pr-12/kasse-04`), mit dem gemeldeten Merge eines Pakets oder mit `stage: build`. **Belegt** heißt `stage: verify` oder geschlossen, **im Hauptprojekt** heißt im Haupt-Branch geschlossen.
- **Jetzt baubar** ist ein offenes Ticket mit `ready-for-agent`, dessen Blocker erfüllt sind: im selben Strang gebaut, sonst geschlossen oder in der Prüfspalte. Eine Zeile `**Wartet auf:**` hält es, bis der Stand-Branch jeden genannten Pull Request enthält. Steht es in einem begonnenen Paket, ist es schon im Bau und zählt hier nicht.
- **Tickets für dich** sind Tickets außerhalb des Strangs mit `ready-for-human` oder `needs-info`, an denen offene Tickets des Strangs hängen.
- **Bereiche** heißen wie in ihrer `spec.md`. Ein in `lauf.json` geänderter `title` bleibt beim nächsten Zählen stehen.

`zaehlen` nennt die Tickets hinter den Zahlen. Was sich nicht belegen lässt, fehlt: Gibt es ein Ticket auf dem Stand-Branch nicht, entfällt die Zahl der Kriterien; nennt nur ein Teil der Meilensteine Tickets, rechnet `zaehlen` die Zahlen neben dem Balken nicht. Gezählte Zahlen gehen denen vor, die ein Fachbereich unter `progress` meldet. Was als Nächstes frei wird, schreibst du selbst: `strang kasse --metriken '{"next":"drei, sobald der Drucker da ist"}'`.

## Als Artefakt

`bauen` schreibt `index.html` und `leitstand.pdf` und nennt Adresse und Fähigkeiten. Beide Dateien gehen zusammen mit `publish_files` hinaus; die Adresse kommt einmal mit `vorhaben --seite <adresse>` in die Laufdatei. Der Nutzer antwortet mit Knöpfen, die Antworten liegen in der Datenbank des Artefakts: `db_list` mit `as_file` für `answers`, `steuerung` und `nachrichten`, dann `antworten <dateien>` (trägt Antworten und Tempo ein), zuletzt die ausgegebenen Quittungen mit `db_write`. Von mehreren Antworten auf eine Frage zählt die späteste. Eine Zeile, die der Befehl nicht versteht, nennt er mit ihrer Nummer. Steht in `lauf.json` schon eine andere, bleibt sie, und der Befehl nennt beide.

## PDF im Bericht

`leitstand.pdf` ist dieselbe Seite auf A4, ohne Knöpfe, ohne Anrede und ohne Hinweise an den, der den Leitstand pflegt, mit Ziel, Stand und Seitenzahlen. Es hängt sich an eine Mail oder einen Bericht wie jede Datei; aus dem Artefakt lädt der Nutzer es mit „Als PDF laden“. Die Sätze darin stammen aus `lauf.json`. Schreib sie darum so, dass sie auch jemand versteht, der das Vorhaben nicht kennt.

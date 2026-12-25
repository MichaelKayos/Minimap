# Befunde: Projekt-Kit, die Leser (geteilte-domaene/12, 13, 14)

Gegengeprüft am 25. Dezember 2026. Geprüfter Stand: `2eb8fb58e`. **Behebung:** in Arbeit in der Improvement-Sitzung, Branch `pr-369/befunde-*`

## 1. P1 · geteilte-domaene/12

**Stelle:** src/shared/pull-request-record.ts, parseRecord (Aufruf parse(parts[1]!, { maxAliasCount: 0, logLevel: 'silent' })); kein Größenlimit in der Funktion

**Befund:** Eine kleine Akte aus einem fremden Klon hängt den Leser auf. Gemessen am Bündel des Stands 2eb8fb58e: ein Kopf mit `x: ` und 400 mal `{` braucht 6,1 s, 1.000 mal `{` (rund 1 KB) war nach 8 s nicht fertig. Ursache ist toJS von `yaml`: Es wandelt Sammlungen als Schlüssel ineinander um (400 Ebenen 7,2 s, 600 Ebenen 38,9 s, das Parsen selbst 13 ms). `maxAliasCount: 0` schützt davor nicht. Weil `logLevel: 'silent'` Fehler übergeht, müssen die Klammern nicht einmal schließen. Zweiter Weg: viele Schlüssel laufen quadratisch, 20.000 (189 KB) 4,7 s, 40.000 (389 KB) 19,4 s. Anders als readFrontmatter (64 KiB) und readBpmn (1 Mio. Zeichen) hat parseRecord keine eigene Grenze; die 1 MiB stehen nur beim Aufrufer in src/main/pull-requests/files.ts. Das Verhalten ist aus src/main übernommen, nicht neu. Es trifft heute den Hauptprozess beim Öffnen eines solchen Ordners und später das Kit.

**Vorschlag:** In parseRecord selbst die Größe des Kopfs begrenzen (etwa 64 KiB). Mit parseDocument lesen und vor toJS per visit jeden Schlüssel ablehnen, der eine Sammlung ist, dazu Verweise. Am besten ein gemeinsamer Helfer für parseRecord, readFrontmatter und environment-file/read.ts. Test mit 1.000 mal `{` und Zeitgrenze.

**Gegenprüfung:** Am Bündel von 2eb8fb58e nachgemessen: Kopf mit `x: ` und 400 mal `{` braucht 5,0 s und gilt danach als gelesen; 20.000 Schlüssel brauchen 3,0 s. parseRecord hat keine eigene Grenze, `maxAliasCount: 0` hilft nicht. Das Verhalten ist aus src/main übernommen, aber die Funktion ist jetzt der reine Leser für fremde Klone, und rund 1 KB genügt. Eine Größengrenze allein reicht nicht. Nötig ist auch die Ablehnung von Sammlungen als Schlüssel vor toJS: visit mit isCollection(pair.key) und Abbruch erkennt 700 Ebenen in 13 ms.

## 2. P1 · geteilte-domaene/13

**Stelle:** src/shared/agent-profiles/read.ts, readFrontmatter (document.toJS({ maxAliasCount: 0 }))

**Befund:** Dieselbe Falle bei Profilen, trotz der Grenze von 64 KiB: Ein gültiges Profil mit `x: ` und 400 mal `{` und 400 mal `}` braucht 6,0 s, mit 700 Paaren (rund 1,5 KB) 60,1 s, danach gilt es als gelesen. Die Prüfung auf Verweise per visit greift nicht, weil keiner vorkommt. listProfiles liest jede Datei des Ordners so; wenige Dateien blockieren das Kit und heute den Scan der Inbox im Hauptprozess für Minuten. Gespräche und Nachrichten der Inbox laufen durch dieselbe Funktion. Das Verhalten ist aus src/main/agent-profiles/markdown.ts übernommen.

**Vorschlag:** Im vorhandenen visit neben Alias auch Pair prüfen: Ist der Schlüssel eine Sammlung (isCollection), dann `invalid-frontmatter`, vor toJS. Test mit 700 verschachtelten Paaren.

**Gegenprüfung:** Bestätigt: 400 Paare brauchen 5,0 s, 500 Paare 13,6 s, weit unter 64 KiB. Die Prüfung im visit sieht nur Alias, toJS läuft vor der Prüfung der Felder. Eigene Stelle neben Index 0, gleiche Ursache; ein gemeinsamer Helfer bietet sich an. Der vorgeschlagene Fix greift, im visit nach dem ersten Fund abbrechen.

## 3. P1 · geteilte-domaene/14

**Stelle:** src/shared/workflows/file.ts, readWorkflowFile, über readBpmn und parseDocument in src/shared/workflows/bpmn/xml.ts

**Befund:** Kaputtes XML läuft in @xmldom/xmldom quadratisch, die einzige Grenze sind 1 Mio. Zeichen. Gemessen: `<!` mit 200.000 Leerzeichen 19,5 s; `<a>` und 20.000 mal `<b` (40 KB) 15,6 s; `<a>` und 20.000 mal `<![CDATA[` (180 KB) 10,3 s; 40.000 mal `<!--` (160 KB) 12,1 s. Eine Datei nahe der Grenze blockiert das Kit und die Bibliothek im Hauptprozess für Minuten. readBpmn ist unverändert, aber diese Funktion wird jetzt die Tür des Kits für fremde Klone.

**Vorschlag:** Vor dem Parser billig ablehnen: unbekannte `<!…`-Formen, nicht geschlossene Kommentare und CDATA, Tags ohne `>`. Oder beim ersten Fehler abbrechen (der errorHandler wirft, statt nur `failed` zu setzen) und die Grenze deutlich senken. Reicht das nicht, als bekannte Grenze an Ticket 17 weitergeben.

**Gegenprüfung:** Bestätigt: `<!` mit 100.000 Leerzeichen 3,5 s, `<a>` und 20.000 mal `<b` (40 KB) 7,2 s, 20.000 mal `<!--` 2,6 s, CDATA 5,6 s. Erlaubt sind 1 Mio. Zeichen, der Aufwand wächst quadratisch. Gleiche Klasse wie Index 0 und 1, darum P1 statt P2. Zum Fix: Ein werfender errorHandler senkt `<a>`, `<b`, `<!--` und CDATA auf höchstens 1 ms. `<!` mit Leerzeichen (5,1 s) und `<?a ` ohne Ende (3,6 s bei 20.000) bleiben langsam und brauchen eine billige Ablehnung vor dem Parser.

## 4. P2 · geteilte-domaene/12

**Stelle:** tests/unit/scripts/pr-record-app.test.ts (EXPECTED) und Kommentar im Ticket, Zeile „Unbekannte Fassung, unbekannte Stufe, YAML mit Verweisen“

**Befund:** Eine Klasse von Abweichungen fehlt im Test und im Kommentar: Pflichtfelder fehlen oder haben den falschen Typ. Eine Akte ohne `title` und eine mit `github.number: x` liest das Skript, die App lehnt beide ab (selbst mit beiden Parsern geprüft). Der Kommentar nennt als Gründe für die Ablehnung durch die App nur Fassung, Stufe und Verweise.

**Vorschlag:** Eine Fixture ohne `title` ergänzen (`nur das Skript liest`) und im Kommentar „jeder andere Verstoß gegen das Schema“ nennen.

**Gegenprüfung:** Bestätigt: Ohne `title` liest das Skript die Akte, die App gibt undefined. Weder EXPECTED noch der Kommentar im Ticket nennen diese Klasse. Das Kriterium verlangt streng genommen nur Abweichungen an denselben Akten und ist damit erfüllt, darum P2.

## 5. P2 · geteilte-domaene/12

**Stelle:** tests/unit/scripts/pr-record-app.test.ts:53-56 (Filter für `owner` und `claim`) und ofApp

**Befund:** Der Test sagt, eine neue Abweichung müsse hier erscheinen, vergleicht aber gerade die neu gelesenen Felder nicht. `claim` ist ausgefiltert, `RecordContent.blockers` kommt in ofApp nicht vor (verglichen wird das rohe `meta.blocked_by`). Probe mit fassung-3-lokal.md: Mit `status: "vielleicht"` gibt die App `claim: null`, das Skript den Rohwert. Mit `claim.since: 7` gibt die App `null`, das Skript 7. Mit `kind: "wunsch"` gibt die App `other`, das Skript `wunsch`. `differences()` meldet in allen drei Fällen `[]`. Diese Abweichungen fehlen auch in der Liste im Ticket, obwohl das Kriterium jede verlangt und Ticket 17 genau diese Felder nutzt.

**Vorschlag:** In ofApp `claim` (Status, seit) und `blockers` aus dem gelesenen Ergebnis aufnehmen und mit den Werten des Skripts vergleichen. Eine Fixture mit unbekanntem Status und unbekannter Blockerart ergänzen und beide Abweichungen in EXPECTED und im Ticket nennen.

**Gegenprüfung:** Bestätigt mit fassung-3-lokal.md: Bei `status: vielleicht` gibt die App claim null, das Skript den Rohwert; bei `since: 7` null gegen 7; bei `kind: wunsch` blockers mit `other` gegen `wunsch`. Der Test filtert `claim` aus und vergleicht nur das rohe `meta.blocked_by`, meldet also nichts. Er widerspricht damit seinem eigenen Kopfkommentar. An den vorhandenen Fixtures fehlt keine Abweichung, darum P2. Anderer Gegenstand als Index 3.

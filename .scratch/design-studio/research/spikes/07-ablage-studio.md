# Spike 07 (SP-05): `.minimap/studio/` bei Konflikten und Worktrees

Stand: 12. Dezember 2026. Ticket: [07](../../issues/07-spike-ablage-studio.md). Bezug: [Spec](../../spec.md) Q6, Q14, Q16, N2, N5, N14; [Konzept](../../specs/design-studio.md) §9 „Persistenz und Eigentum“, §12 ADR-B05.

Gemessen auf Windows 11 Pro (NTFS), Node 24.20.0, git 2.48.1, chokidar 6.0.0, Valibot 1.6.0. Die Versuche laden den **echten Datei-Adapter** von Minimap (`src/main/adapters/node-files/`, über jiti) und den **echten Wächter-Adapter** (`src/main/adapters/chokidar/file-watcher.ts`); nur `claimReplace` (Vorschlag, Abschnitt 3.4) und der Mess-Nachbau des Fensters (W) sind nachgebaut. macOS und Linux sind nicht gemessen.

## Ergebnis in Kürze

- **Ablage:** je Datensatz eine Datei, `prototypes/pr-<id>.json`, `notes/an-<id>.md`, `handoffs/ho-<id>.md`, IDs aus Zeit und Zufall statt Zähler. Anzeigenummern („01“) werden beim Lesen abgeleitet, nie gespeichert. Session, Lauf, Zustellung, Aufnahmen und Entwürfe liegen lokal in den App-Daten (N14).
- **Konflikte:** Verglichen wird der Inhalt (SHA-256, `version` des Ports), nicht die Revision; geschrieben wird über `EnvironmentFiles.update` mit `expect`. Zwei Fenster: nie Verlust (200 von 200 Runden deterministisch). Externer Editor: Die App überschreibt nur in einem gemessenen Fenster von 2,2 ms (Median, p95 4,4 ms) zwischen Prüfen und Ersetzen etwas Ungesehenes; unter Dauerlast 20 Mal bei 209 App-Schreibvorgängen. Das Kriterium „kein stiller Verlust“ ist damit für den externen Editor mit dem heutigen Port **nicht erfüllt**. Der Vorschlag `claimReplace` schließt das Fenster (0 bei 859), kostet aber ein kurzes Fehlen der Datei und Konfliktkopien im eingecheckten Ordner. Entscheidung nötig (Abschnitt 3.4).
- **Git:** Zufällige IDs mergen ohne Konflikt; Zähler-IDs geben `add/add`. Verschieden viele Änderungen an derselben Rückmeldung kollidieren an der Zeile `revision:`; die Datei fällt dann allein aus, die übrigen bleiben lesbar.
- **Worktree:** Es gilt die `.minimap/studio/` der Umgebung, die das Fenster zeigt; die Kopien in Worktrees ignoriert das Studio. Nur der Auftrag liegt im Arbeitsordner der empfangenden Session, weil der Prompt einen relativen Pfad nennt und der Agent dort `## Ergebnis` schreibt.
- **Neuere Schema-Version:** wird best effort gelesen und nur angezeigt; jeder Schreibweg lehnt mit `newer-version` ab, geprüft am Text, der beim Schreiben gelesen wird.

## Was lief und was nur gelesen ist

| Aussage | Grundlage |
|---|---|
| Beispieldateien gültig, neuere Fassung nur lesen, fremde Schlüssel bleiben, Doppelklick mit einer ID, Löschen und Speichern gegen alten Stand, `=======` kein Konflikt, N14-Scan | **gelaufen:** `spikes/design-studio-07/01-schema.mjs`, Ausgabe `results/01-schema.txt` |
| Zwei Fenster, Revisionszähler gegen Inhalt, Editor (3 Speicherarten), zwei App-Prozesse, Fenster W | **gelaufen:** `02-concurrency.mjs 5000 3`, Ausgabe `results/02-concurrency.txt` |
| Gehaltene Datei (PowerShell), Ereignisse des Wächters, Lesen mitten im Speichern, Kontrolle zu `EPERM` | **gelaufen:** `03-lock-and-watcher.mjs` (zweimal), Ausgabe des zweiten Laufs in `results/03-lock-and-watcher.txt` |
| Konfliktanzeige, „Von außen geändert“, Erkennen eigener Schreibvorgänge, Sammelfenster 200 ms, erneutes Lesen (3.1 Punkte 5–8) | **Entwurf, nicht gelaufen**; abgeleitet aus den Messungen und dem Clickdummy (C10) |
| Merge-Fälle 1–7 | **gelaufen:** `04-git-merge.mjs`, Ausgabe `results/04-git-merge.txt` |
| Worktree-Fälle a–e | **gelaufen:** `05-worktree.mjs`, Ausgabe `results/05-worktree.txt` |
| Minimap zählt „untracked“ als ungespeicherte Änderung; Wächter fasst nicht zusammen; `collectMs` 120–180 ms | **gelesen:** `src/shared/git/worktree-details.ts`, `src/main/ports/file-watcher.ts`, `src/main/agent-inbox/index.ts`, `src/main/workflow/` |
| Eine App-Instanz je Rechner (`requestSingleInstanceLock`) | **gelesen:** `src/main/adapters/electron/app-shell.ts`; ob Dev- und installierte App sich gegenseitig sperren, nicht geprüft |
| Claude Code fragt beim Lesen und Ändern außerhalb seines Arbeitsordners nach | **nicht geprüft**, Annahme aus der Doku; spielt für die Worktree-Entscheidung nur als Zusatzgrund mit |
| Wie Claude Codes Werkzeug `Edit` eine Datei speichert (an Ort und Stelle oder Temp + Umbenennen) | **nicht geprüft**; beide Muster sind in Versuch 2 abgedeckt |

## 1. Ablage und Dateiformat

```
.minimap/studio/                      eingecheckt (Q16), Minimap ändert .gitignore nicht
  prototypes/pr-<id>.json             Name, Quelle; keine Session (N14)
  notes/an-<id>.md                    eine Rückmeldung: Frontmatter + Kommentar
  handoffs/ho-<id>.md                 eingefrorener Auftrag + „## Ergebnis“ vom Agenten
```

Lokal in den App-Daten je Umgebung (nicht eingecheckt): Zuordnung Prototyp → Session (N14), Zustelljournal je Auftrag („Wartet“, „Gesendet“, „Zurückgehalten“, verworfen, Session- und Lauf-ID, N5), Aufnahmen und Belege mit Hash (Q6), Entwürfe und offene Tabs (Q18). „Zugewiesen“ leitet sich aus dem Journal ab und steht nicht in der Rückmeldung.

**Beispieldateien** (echtes Ergebnis): [`fixtures/design-studio/studio/`](../../../../fixtures/design-studio/studio/) mit zwei Prototypen (Datei, Dev-URL), drei Rückmeldungen (Elementziele, Bereich, erledigt) und einem Auftrag mit Ergebnis; dazu [`newer/`](../../../../fixtures/design-studio/newer/) (Fassung 2), [`broken/`](../../../../fixtures/design-studio/broken/) (Konfliktmarken, falsche Felder), [`edge/`](../../../../fixtures/design-studio/edge/) (Überschrift mit `=======`) und [`cases.json`](../../../../fixtures/design-studio/cases.json) mit dem erwarteten Leseergebnis je Datei.

**Felder.** Snake-Case wie die Inbox (`schema_version`, `created_at`).

| Datei | Pflichtfelder | Bewusst nicht darin |
|---|---|---|
| Prototyp (JSON) | `schema_version`, `id`, `name`, `created_at`, `source`: `null` · `{ kind: file, path }` (relativ, ohne `..`) · `{ kind: url, origin, route }` (nur Loopback-Herkunft; Route ohne Query und Fragment) | Session, Startauftrag, Query, Anmeldedaten |
| Rückmeldung (Markdown) | `schema_version`, `id`, `prototype`, `created_at`, `revision`, `route`, `viewport`, `review` (`open`, `in-review`, `resolved`), `targets` (1–8) oder `area`; Kommentar als Text (1–2.000 Zeichen) | Nummer, Zustellung, „Zugewiesen“, Aufnahme-IDs, Autor |
| Auftrag (Markdown) | `schema_version`, `id`, `prototype`, `created_at`, `items` (je `note` und `revision`, 1–10); im Text Anweisung, je Rückmeldung eine eingefrorene Kopie mit Nummer zum Zeitpunkt des Auftrags, `## Ergebnis` | Session, Lauf, Zustellstand, Profil |

**IDs.** `<präfix>-` plus 10 Zeichen Zeit (ms, Crockford-Base32) plus 8 Zeichen Zufall (40 Bit), z. B. `an-01m9j631vryj1tbam6`. Nach Zeit sortierbar, kein Zähler, keine Rechner- oder Session-Angabe. **Doppelklick:** Die ID entsteht einmal, mit dem Entwurf (Rückmeldung) bzw. der Vorschau (Auftrag), nicht je Klick; angelegt wird mit `createExclusive`, ein zweiter Aufruf mit derselben ID bekommt `exists`. Gemessen: zwei gleichzeitige Aufrufe ergeben „angelegt“ und `exists`, eine Datei. Eine frische ID je Klick würde zwei Dateien anlegen.

**Anzeigenummern.** Je Prototyp der Rang nach `created_at`, bei Gleichstand nach ID, zweistellig. Nicht gespeichert, also nie ein Merge-Konflikt. Preis: Nach einem Merge kann eine Nummer nach hinten rücken. Gemessen in Merge-Fall 1: Main hatte „02 Main: Button ausschreiben“, nach dem Merge zweier früher angelegter Rückmeldungen ist es „04“. Auftrag, Prompt und Marker verweisen deshalb auf die ID; die Nummer im Auftragstext ist die zum Zeitpunkt des Auftrags.

**Revision.** Ganzzahl, jede Änderung durch die App +1; Bezeichnung für Aufträge (`an-…@3`) und die Oberfläche („r3“), **nie** Grundlage des Vergleichs (Abschnitt 3).

## 2. Unbekannte Schema-Version

Skizze: `spikes/design-studio-07/lib/studio.mjs` (`readStudio`, `previewSchema`, `patchNote`, `editNote`).

- `schema_version` fehlt: Fassung 1 (von Hand oder vom Agenten angelegt), wie die App-Daten (`adapters/app-data/index.ts`). Die Inbox lehnt dagegen alles außer 1 ab; das Studio liest neuere Fassungen, weil Rückmeldungen im Team aus neueren Minimaps kommen.
- `schema_version` > 1: `{ kind: 'newer', preview }`. `previewSchema` liest jedes Feld einzeln mit `v.fallback(v.optional(…), undefined)`; was nicht passt, fällt weg, nie ein Fehler. Anzeige read-only mit dem Wort „Mit neuerer Version gespeichert“ (Wortlaut wie Konzept §9).
- Schreiben: `patchNote` liest den Text **im `change` von `update`**, also den Stand beim Schreiben, nicht den der Oberfläche, und gibt bei neuerer Fassung `undefined` mit Grund `newer-version` zurück. Gemessen: Ablehnung mit `newer-version`, Datei Byte für Byte unverändert. Löschen einer solchen Datei: Empfehlung ebenfalls nicht aus dem Studio (der Explorer kann es).
- Fremde Schlüssel und YAML-Kommentare bleiben: Geändert wird das YAML-Dokument (`parseDocument`), nicht ein neu serialisiertes Modell. Gemessen: `reviewer_hint` und `# von Hand` bleiben, Revision 2 → 3.
- Nie eine ungültige Datei schreiben: Das Ergebnis wird vor dem Schreiben erneut validiert (`review: assigned` → `invalid-fields`, nichts geschrieben).
- Eine Datei mit Konfliktmarken liest sich als `conflicted`, eine mit falschen Feldern als `invalid-fields`; die übrigen bleiben lesbar (Merge-Fälle 4 und 5). Als Konflikt zählt nur das Paar `<<<<<<<` und `>>>>>>>`: Eine Zeile `=======` allein ist Markdown (Setext-Überschrift, auch im `## Ergebnis` eines Agenten) und liest sich gültig (`fixtures/design-studio/edge/`).

## 3. Gleichzeitige Änderungen

### 3.1 Schema

Punkte 1–4 sind gemessen (3.2, 3.3, Abschnitt 2); Punkte 5–8 sind ein Entwurf, nicht gelaufen, bis auf die dort als gemessen bezeichneten Teile.

1. **Eine Datei je Rückmeldung**, damit sich Änderungen an verschiedenen Rückmeldungen nie berühren.
2. **Basis ist der Inhalt.** Die Oberfläche hält zur Rückmeldung die `version` (SHA-256 der Bytes), die sie gelesen hat; Speichern ist `files.update(env, entry, change, { expect: { version } })`. Die Revision allein reicht nicht: Gemessen (A2) ändert ein Editor den Text, die Revision bleibt 202, ein Vergleich über die Revision hätte geschrieben; der Vergleich über den Inhalt meldet `changed`, der Text von Hand bleibt.
3. **Nur der Hauptprozess schreibt.** Zwei Fenster laufen im selben Hauptprozess; `locked` im Adapter ordnet die Schreibvorgänge je Datei. Ein zweiter Prozess, der selbst schreibt (Dev- neben installierter App, ein MCP-Prozess für `report_result`), verliert Stände (gemessen F).
4. **Der Entwurf bleibt immer.** Jede Ablehnung (`changed`, `locked`, `failed`, `newer-version`) lässt den Entwurf im Editor und in den App-Daten (Q18).
5. **Was die Oberfläche zeigt** (Clickdummy C10): Beim Speichern mit `changed` erscheint über dem Entwurf „Inzwischen geändert · r{n}“ mit dem aktuellen Text und den Knöpfen „Aktuellen Stand laden“ und „Als neue Rückmeldung speichern“ (neue ID, der Entwurf geht nicht verloren). Ist die Datei inzwischen gelöscht (gemessen: Speichern gibt `changed` und legt nichts neu an), gibt es keinen Stand zum Laden: „Inzwischen gelöscht“ mit „Wiederherstellen“ (gleiche ID, `expect: 'absent'`) und „Als neue Rückmeldung speichern“. Löschen aus dem Studio läuft mit `remove(…, { expect: { version } })`; gegen einen alten Stand gibt es `changed`, die Datei bleibt (gemessen). Ohne offenen Entwurf übernimmt die Liste den neuen Stand ohne Rückfrage.
6. **Überschriebener eigener Stand.** Ein Editor, der blind speichert, kann einen Stand der App ersetzen (in allen Editor-Läufen gemessen). Verhindern lässt sich das nicht, erkennen schon: Die App merkt sich je Rückmeldung den zuletzt selbst geschriebenen Text und seine Revision. Liest sie danach eine **kleinere** Revision, wurde ihr Stand ersetzt: Die Zeile zeigt „Von außen geändert“ und bietet „Meine Fassung wiederherstellen“ (schreibt sie als neue Revision gegen den aktuellen Stand). Gleiche Revision mit anderem Inhalt ist mehrdeutig (ein Editor kann auch den Stand der App geladen und geändert haben) und gilt nur als Änderung von außen, ohne Angebot.
7. **Vorübergehende Gründe sind kein Befund.** Mitten im Speichern eines anderen Programms liefert Lesen `missing`, `failed`, `read-only` oder einen halben Text (gemessen P, Abschnitt 3.3). Erst nach Ruhe neu lesen (Wächter sammelt etwa 200 ms, dann bis zu drei Versuche über etwa 1 s), bevor „gelöscht“ oder „Datei fehlerhaft“ erscheint.
8. **Wächter:** Ordner `notes/`, `handoffs/`, `prototypes/` mit Tiefe 0; nur Namen nach dem ID-Muster mit `.md` bzw. `.json` zählen. Temp-Dateien der App (`.<name>.minimap-<hex>.tmp`) und von Editoren (`~`, `.tmp~`) ignorieren. Eigene Schreibvorgänge an der geschriebenen `version` erkennen und nicht als Änderung von außen melden.

### 3.2 Ergebnisse Versuch 2 (gelaufen)

**A, zwei Fenster:** 200 Runden, beide mit derselben `version`, gleichzeitig `editNote`: genau einer gespeichert, der andere `changed`, 200 von 200; nie beide.

**B–D, App gegen Editor in eigenem Prozess**, 3 Wiederholungen je 5 s, Editor speichert mit Pausen bis 2 ms bzw. 40 ms (Dauerlast, weit über menschlichem Takt). Die Kette aller erfolgreichen Schreibvorgänge wird über `<token> <- <basis>` im Kommentar rekonstruiert; verloren ist, was nicht in der Kette liegt.

| Summe über 18 Läufe je Variante | App geschrieben | Editor-Stand von der App überschrieben, ungesehen | App-Stand vom Editor überschrieben | Konfliktkopien | Endstand gültig |
|---|---|---|---|---|---|
| `update` (heute) | 209 | **20** | 25 | 0 | 18/18 |
| `claimReplace` (Vorschlag) | 859 | **0** | 17 | 93 | 18/18 |

Aufgeteilt nach Speicherart (`update`): an Ort und Stelle 1 Verlust, Temp + Umbenennen 5, Sicherung (vim) 14. „App-Stand vom Editor überschrieben“ ist das blinde Speichern des simulierten Editors (liest, prüft nicht); das kann die App nur erkennen (3.1 Punkt 6). Einzelheiten je Lauf in `results/02-concurrency.txt`.

**F, zwei App-Prozesse ohne gemeinsame Sperre**, 3 × 5 s: mit `update` 7 verlorene Stände bei 158 Schreibvorgängen, mit `claimReplace` 0 bei 315.

**W, Breite des Fensters** zwischen Ende des Prüfens und Ende des Umbenennens (nachgebaut wie `replaceWith`, 300 Mal): Median 2,24 ms, p95 4,39 ms, Maximum 10,8 ms. Speichert ein Editor alle 30 s, trifft er bei einem Schreibvorgang der App mit etwa 4 ms / 30 s ≈ 1 : 7.500 in dieses Fenster.

**Nebenbefunde Windows** (gelaufen):
- Speichert ein Editor über Temp + Umbenennen, während die App die Datei zum Lesen oder Prüfen offen hat, scheitert sein Umbenennen mit `EPERM` (25 bis 120 Mal je Lauf unter Dauerlast). Kontrolle (Versuch 3, K): derselbe Editor allein 320 Speichervorgänge ohne Fehler, mit einem Leser der App in Schleife 192 `EPERM` bei 570. Ein echter Editor zeigt dann einen Speicherfehler; kein Verlust, aber störend. Die App hält Dateien nur Millisekunden offen.
- Unter Last kam bei `update` vereinzelt `read-only` zurück, obwohl die Datei nicht schreibgeschützt war (die Datei war gerade im Löschen); siehe 3.1 Punkt 7.

### 3.3 Ergebnisse Versuch 3 (gelaufen)

**Gehaltene Datei.** PowerShell öffnet die Datei mit `[IO.File]::Open(…, 'Read', <Freigabe>)`, die App ändert sie über `update`:

| Freigabe des Halters | gehalten | Lesen | `update` | Text danach |
|---|---|---|---|---|
| None | 100 / 1500 ms | `failed` | `failed` (sofort) | unverändert |
| Read, ReadWrite, ReadWrite + Delete | 100 ms | ok | gespeichert nach Wiederholungen (238–486 ms) | r3 |
| Read, ReadWrite, ReadWrite + Delete | 1500 ms | ok | `locked` (322–597 ms) | unverändert |

Zwei Läufe; die Spannen umfassen beide.

Auch mit Freigabe „Delete“ lässt Windows das Ersetzen einer offenen Datei nicht zu; die Wiederholregel des Adapters (10 × 20 ms) deckt kurze Halter ab. Hält ein Programm die Datei ohne Lesefreigabe, meldet der Port `failed` statt `locked`: Die Oberfläche kann „gesperrt“ dann nicht als Wort zeigen.

**Ereignisse des Wächters** je Speichervorgang (echter Adapter, `atomic: false`, zwei Läufe): an Ort und Stelle 3 Meldungen in 21–30 ms; Temp + Umbenennen 8 in 35–66 ms; Sicherung (vim) 9–10 in 33–161 ms; Git (löschen, neu anlegen) 6 in 34–36 ms; die App selbst (`update`) 11 in 79–180 ms, darunter ihre Temp-Datei und Meldungen am Ordner selbst. Ein Sammelfenster um 200 ms fasst jede Speicherart zu einem Lesen zusammen.

**Lesen mitten im Speichern** (Leser in Schleife, 400 Speichervorgänge, Kommentar 2.000 Zeichen, zwei Läufe): an Ort und Stelle 5–12 halbe Texte bei 76–102 Lesevorgängen; Temp + Umbenennen 62–66 `failed`; Sicherung 52–71 `failed` und 1–3 `missing`; Git 53–63 `failed` und 2–6 `missing`. Leer war keiner. Halbe Texte scheitern an der Validierung und dürfen nur „noch einmal lesen“ auslösen.

### 3.4 `claimReplace`: das Fenster schließen (Vorschlag, nachgebaut)

`spikes/design-studio-07/lib/claim.mjs`. Statt „prüfen, dann darüber umbenennen“: Zieldatei zur Seite umbenennen (danach hat nur noch die App, was dort lag), den beiseitegelegten Stand prüfen, dann den neuen Text mit `link` anlegen, was an allem scheitert, was inzwischen neu entstand. Passt der Stand nicht, wird er mit `link` zurückgelegt; entstand inzwischen etwas Neues, bleibt er als sichtbare `…konflikt-<zeit>` liegen.

- Gemessen: 0 ungesehen überschriebene Stände gegen alle drei Editor-Arten und gegen einen zweiten App-Prozess.
- Preis: Für wenige Millisekunden fehlt die Datei (Editoren und Agent lesen `missing`; ein offener Editor kann kurz „gelöscht“ zeigen). Unter Dauerlast 93 Konfliktkopien in 18 Läufen; meist ein Duplikat eines Stands, der ohnehin in der Kette liegt, aber eine Datei im eingecheckten Ordner `.minimap/studio/notes/`, die in `git status` erscheint und die jemand aufräumen muss. Sie müsste einen Namen bekommen, den das Studio nicht als Rückmeldung liest. Braucht harte Verweise (NTFS, APFS, ext4; auf FAT der Rückfall wie `createFrom`).
- **Empfehlung:** Für das Studio-MVP `update` wie heute, mit 3.1 Punkt 3 und 6. Das heißt, mit einer bekannten Lücke auszuliefern: Speichert ein Editor in den 2–4 ms zwischen Prüfen und Ersetzen, geht sein Stand ohne Anzeige verloren. Das muss der Nutzer (die Entscheidung im Grilling) ausdrücklich annehmen. `claimReplace` als eigenes Technik-Ticket für den Datei-Adapter prüfen (betrifft jeden Aufrufer von `update`, auch Tickets und `workflow.json`), mit macOS und Linux.

## 4. Git-Merge (gelaufen, `results/04-git-merge.txt`)

| Fall | Ergebnis |
|---|---|
| 1 Beide Branches legen Rückmeldungen an, zufällige IDs | Merge ohne Konflikt; Nummer einer Main-Rückmeldung rückt von 02 auf 04 |
| 2 Beide legen „an-02“ mit Zähler an | `CONFLICT (add/add)` |
| 3 Dieselbe Rückmeldung, verschiedene Felder, je eine Änderung (r1 → r2) | Merge ohne Konflikt; Ergebnis „r2, erledigt, neuer Text“: einen Stand, den niemand geschrieben hat. Darum friert der Auftrag eine Kopie des Textes ein (Q14); „@2“ ist nur Bezeichnung. |
| 4 Verschiedene Felder, verschieden viele Änderungen (r3 gegen r2) | `CONFLICT (content)` an `revision:`; die Datei liest sich als `conflicted`, die zweite Rückmeldung bleibt lesbar |
| 5 Derselbe Text auf beiden Seiten | `CONFLICT (content)`, wie 4 |
| 6 Ändern gegen Löschen | `CONFLICT (modify/delete)`, die geänderte Fassung bleibt im Arbeitsordner und liest sich gültig |
| 7 `core.autocrlf=true` | Arbeitsordner mit CRLF liest sich; Ändern behält CRLF, `git diff` zeigt nur die zwei geänderten Zeilen. `version` (SHA-256) ist damit je Arbeitsordner verschieden, wird aber nie geteilt |

Folgerung: Layout „eine Datei je Datensatz, zufällige IDs, abgeleitete Nummern“ vermeidet Konflikte beim Anlegen ganz. Konflikte bleiben nur, wenn zwei Branches dieselbe Rückmeldung ändern; dann fällt genau diese Datei aus („Konflikt in der Datei“, Öffnen im Editor), bis der Nutzer ihn löst. Minimap löst Merge-Konflikte nicht selbst (ADR 0016: Minimap merged nie). Ohne Zähler in der Datei fiele Fall 4 weg; dann bräuchte der Auftrag einen Inhalts-Hash als Bezug, was Q14 widerspricht und für Menschen schlechter lesbar ist. Empfehlung: Zähler behalten, Fall 4 ist selten (Rückmeldungen ändert der Nutzer im Hauptordner, Agenten ändern sie nicht).

## 5. Worktrees (gelaufen, `results/05-worktree.txt`)

| Fall | Ergebnis |
|---|---|
| a Nicht eingecheckter Auftrag im Hauptordner | Im Worktree unter demselben relativen Pfad nicht vorhanden; ein Verweis-Prompt an eine Session im Worktree zeigt ins Leere |
| b Rückmeldung im Hauptordner erledigt (committet) | Die Kopie im Worktree bleibt `open`: Stand beim Abzweigen bis zu Merge oder Rebase |
| c Auftrag im Worktree, Agent schreibt Ergebnis und ändert den Prototyp | Für die Session lesbar; `git status`: `?? .minimap/studio/handoffs/`; `git worktree remove` ohne `--force` scheitert; Minimap zählt „untracked“ als ungespeicherte Änderung, der Worktree ist nicht *sauber* |
| d Agent committet Auftrag und Arbeit; Hauptordner legt inzwischen einen anderen Auftrag an und ändert eine Rückmeldung | Merge ohne Konflikt; der Auftrag mit Ergebnis steht danach im Hauptordner |
| e Gegenprobe: derselbe Auftrag in Hauptordner und Worktree, verschieden ergänzt | `CONFLICT (add/add)` |

**Entscheidung (Empfehlung):**

1. Es gilt die `.minimap/studio/` des Ordners, den das Fenster zeigt (der Umgebung). Für das Fenster des Hauptordners ist das der Hauptordner. Ihre Kopien in Worktrees liest das Studio nicht (Fall b: veraltet). Öffnet jemand einen Worktree selbst als Umgebung, ist es seine eigene Ablage; Minimap sucht dann keinen Hauptordner.
2. Prototypen und Rückmeldungen schreibt das Studio nur dort.
3. Ein Auftrag entsteht genau einmal, im **Arbeitsordner der empfangenden Session** (Hauptordner oder Worktree), weil der Prompt den relativen Pfad nennt und der Agent dort `## Ergebnis` schreibt (Fälle a, c). Nie an zwei Orten (Fall e). Das Studio beobachtet `handoffs/` in jedem aktiven Worktree, an dem eine Prototyp-Session arbeitet, wie das Board die Ticket-Ordner der Worktrees (`workflow/worktree-board.ts`).
   - **Finden:** über die ID, im Hauptordner und in allen aktiven Worktrees. Nach einem Merge liegt derselbe Auftrag an beiden Orten, nach dem Aufräumen nur im Hauptordner. Gleiche ID heißt derselbe Auftrag: Solange der Worktree aktiv ist, gilt seine Fassung, danach die des Hauptordners.
   - **Wer schreibt:** Nach dem Anlegen schreibt nur noch einer in die Datei, auf dem Dateiweg (Q15) der Agent, auf dem Weg über `report_result` (N4) der Hauptprozess der App. Nie beide.
4. Der Auftragstext bittet den Agenten, die Auftragsdatei mit seiner Arbeit zu committen (Fall d: sie kommt mit dem Merge zurück). Tut er es nicht, zeigt der Worktree „ungespeicherte Änderungen“ und „Aufräumen“ geht nicht: sichtbar, nicht still.
5. Folgerung, nicht gemessen: Die Quelle eines Prototyps vom Typ Datei sollte gegen den Arbeitsordner seiner Session aufgelöst werden, sonst zeigt die Vorschau im Hauptordner nicht, was der Agent im Worktree geändert hat.

## 6. Abnahmekriterien

| Kriterium | Ergebnis |
|---|---|
| Beispieldateien für Prototyp, Rückmeldung und Auftrag mit Schema-Version | **erfüllt**: `fixtures/design-studio/studio/`, dazu `newer/`, `broken/`, `cases.json`; alle lesen sich wie erwartet (`01-schema.mjs`) |
| Zwei Fenster und ein externer Editor ändern dieselbe Rückmeldung: kein stiller Verlust | Zwei Fenster: **erfüllt** (200/200). Externer Editor mit dem heutigen Port (`update`): **nicht erfüllt**; in einem Fenster von 2–4 ms (p95) zwischen Prüfen und Ersetzen überschreibt die App einen Stand, den sie nicht gesehen hat (unter Dauerlast 20 Fälle in 209 Schreibvorgängen, im menschlichen Takt etwa 1 : 7.500). Externer Editor mit `claimReplace`: **erfüllt** (0 bei 859; nachgebaut, nur Windows), mit den Kosten aus 3.4. Was ein Editor blind über einen App-Stand schreibt, kann keine App verhindern; die Anzeige dafür (3.1 Punkt 6) ist Entwurf. macOS und Linux: **hier nicht messbar** (nur ein Windows-Rechner). |
| Verhalten in einem Worktree festgelegt | **erfüllt** als Empfehlung (Abschnitt 5), mit echtem `git worktree` belegt |
| Unbekannte Schema-Version wird gelesen, nicht geschrieben | **erfüllt** in der Skizze (`newer-version`, Datei unverändert) |
| Eingecheckte Dateien ohne Session-, Lauf- oder Konto-IDs (N14) | **erfüllt** für die Beispieldateien (Scan mit Gegenprobe in `01-schema.mjs`: UUIDs, Schlüssel `session`/`run`/`account`, E-Mail, absolute Pfade, Query, Zustellwörter). Abweichung im Clickdummy: Er schreibt „verworfen“ in die Auftragsdatei und `review: assigned` in die Rückmeldung; beides gehört in die App-Daten. |

## 7. Folgen für die Tickets

Die Ticketdateien sind nicht geändert; Vorschläge für die Abnahmekriterien:

**08 Prototypen und Reiter „Studio“**
- Neu: Prototyp-JSON nach `fixtures/design-studio/studio/prototypes/`; ID `pr-` aus Zeit und Zufall; Quelle Datei relativ ohne `..`, Dev-URL nur als Loopback-Herkunft plus Route, ohne Query und Fragment.
- Neu: Prototyp mit neuerer `schema_version` erscheint read-only mit „Mit neuerer Version gespeichert“, ändern und löschen im Studio aus; eine ungültige Datei verhindert die übrigen nicht.
- Neu: Studio liest und schreibt nur die `.minimap/studio/` der Umgebung; Kopien in Worktrees zählen nicht.
- Neu (prüfen): Die Quelle vom Typ Datei wird gegen den Arbeitsordner der zugeordneten Session aufgelöst (Worktree).

**15 Rückmeldungen**
- Ändern: „Schreibkonflikt überschreibt keine fremde Revision“ → „Speichern vergleicht den gelesenen Inhalt (`version` des Ports, `update` mit `expect`), nicht die Revision; ein fremder Stand wird nie überschrieben, auch wenn die Revision gleich blieb“.
- Neu: ID `an-` aus Zeit und Zufall, einmal mit dem Entwurf erzeugt; Anlegen mit `createExclusive`, ein zweiter Klick bekommt `exists`. Anzeigenummer je Prototyp aus `created_at` und ID abgeleitet, nicht gespeichert; Marker und Auftrag verweisen auf die ID.
- Neu: Fremde Schlüssel und YAML-Kommentare bleiben beim Ändern (`parseDocument`); ungültige Werte werden nie geschrieben.
- Neu: Rückmeldung mit neuerer Fassung nur lesen; mit Konfliktmarken als „Konflikt in der Datei“ mit „Im Editor öffnen“, die übrigen bleiben.
- Neu: Konfliktanzeige wie C10; „Inzwischen gelöscht“ mit „Wiederherstellen“, wenn die Datei fehlt; der Entwurf bleibt bei jeder Ablehnung; „Gesperrt“ als Wort, wenn ein anderes Programm die Datei hält.
- Neu: Löschen nur gegen den gelesenen Stand (`remove` mit `expect`); sonst `changed`, die Datei bleibt.
- Neu: Liest das Studio nach einem eigenen Speichern eine kleinere Revision, zeigt die Zeile „Von außen geändert“ und „Meine Fassung wiederherstellen“.
- Neu: Als Konflikt in der Datei gilt nur das Markenpaar `<<<<<<<`/`>>>>>>>`, nicht eine Zeile `=======`.
- Neu: Wächter sammelt etwa 200 ms, ignoriert Temp-Dateien (App und Editoren) und eigene Schreibvorgänge; vorübergehende Gründe (`missing`, `failed`, `read-only`, halber Text) führen zu erneutem Lesen, nicht zu „gelöscht“ oder „fehlerhaft“.
- Neu: CRLF-Arbeitsordner (`core.autocrlf=true`) lesen und beim Ändern CRLF behalten.
- Neu: `review` kennt nur `open`, `in-review`, `resolved`; „Zugewiesen“ kommt aus dem Zustelljournal.

**17 Auftrag und Zustellung**
- Neu: Auftrag entsteht genau einmal im Arbeitsordner der empfangenden Session (Hauptordner oder Worktree), mit `createExclusive` und der ID `ho-`, die beim Öffnen der Vorschau entsteht; das Studio beobachtet `handoffs/` auch in Worktrees.
- Neu: Aufträge werden über die ID gefunden, im Hauptordner und in aktiven Worktrees; dieselbe ID an zwei Orten ist ein Auftrag (aktiver Worktree vor Hauptordner).
- Neu: Nach dem Anlegen schreibt nur einer in die Auftragsdatei: der Agent (Dateiweg) oder der Hauptprozess (`report_result`), nie beide.
- Neu: Frontmatter nur `schema_version`, `id`, `prototype`, `created_at`, `items` (`note`, `revision`); Zustellstand („Wartet“, „Gesendet“, „Zurückgehalten“, verworfen), Session und Lauf stehen im lokalen Journal, nie in der Datei.
- Neu: Der Auftragstext bittet darum, die Auftragsdatei mit der Arbeit zu committen.
- Bleibt: „Doppelklick erzeugt genau einen Auftrag“; gedeckt nur, weil die ID mit der Vorschau entsteht und nicht je Klick.

**24 `report_result`** (nicht im Auftrag dieses Spikes, aber betroffen): Der MCP-Prozess schreibt nie selbst in `.minimap/studio/`, sondern meldet an den Hauptprozess, der über `update` schreibt (Versuch F: zwei schreibende Prozesse verlieren Stände).

## 8. Offene Risiken

- **Bekannte Lücke beim externen Editor:** Mit `update` überschreibt die App in einem Fenster von 2–4 ms einen Stand, den sie nicht gesehen hat (gilt für jeden Aufrufer von `update`, auch Tickets und `workflow.json`). Entweder der Nutzer nimmt das an, oder `claimReplace` wird als Technik-Ticket umgesetzt; dann Konfliktkopien im eingecheckten Ordner.
- **Zwei schreibende Prozesse:** Ob eine Dev-App neben der installierten läuft (getrennte Single-Instance-Sperre), ist nicht geprüft; dann gilt Versuch F.
- **Editor mit Temp + Umbenennen** scheitert unter Windows, wenn die App die Datei gerade liest (`EPERM`); selten im menschlichen Takt, für Nutzer aber unerklärlich.
- **`failed` statt `locked`**, wenn ein Programm die Datei ohne Lesefreigabe hält; vorübergehend falsches `read-only` beim Speichern anderer Programme.
- **Nummern rücken nach einem Merge**; Nutzer, die „Rückmeldung 03“ im Chat nennen, meinen danach vielleicht eine andere.
- **Merge erzeugt ungeschriebene Stände** mit gleicher Revision (Fall 3); der eingefrorene Text im Auftrag ist die einzige verlässliche Fassung.
- **Unaufgeräumte Aufträge in Worktrees**, wenn der Agent sie nicht committet.
- **macOS und Linux** nicht gemessen (Umbenennen über offene Dateien geht dort, das Fenster besteht ebenso).

## Dateien

- Bericht: `.scratch/design-studio/research/spikes/07-ablage-studio.md`
- Beispieldateien: `fixtures/design-studio/` (`studio/`, `newer/`, `broken/`, `edge/`, `cases.json`). `broken/` enthält absichtlich Git-Konfliktmarken; `git diff --check` meldet sie, kein Skript des Repositorys prüft darauf.
- Skripte: `spikes/design-studio-07/01-schema.mjs`, `02-concurrency.mjs`, `03-lock-and-watcher.mjs`, `04-git-merge.mjs`, `05-worktree.mjs`; `lib/studio.mjs` (Schemas, Lesen, Ändern), `lib/claim.mjs` (Vorschlag), `lib/writer.mjs` (Schreiber), `lib/real-files.mjs` (lädt den echten Adapter); Ausgaben unter `results/`.
- Aufruf: `node spikes/design-studio-07/<skript>.mjs` im Worktree; `02` nimmt Dauer je Lauf und Wiederholungen (`5000 3`, etwa 5 min).

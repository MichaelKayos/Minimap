# 15: Releases schreiben: anlegen, ändern und veröffentlichen im Katalog

**What to build:** Ein Release lässt sich über Fenster, CLI und MCP anlegen und ändern, auch ohne Fenster; Veröffentlichen ist eine eigene Operation mit eigenen Regeln.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, workflow-board/68, 14

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 97, 107, 116, 146, 278, 281, 282

**Anforderungen:** A2, A4, A11, A23

Die Anforderungen sind die des Plans der Zielarchitektur, nicht die der Spec [Releases](../spec.md).

Einträge (2): `releases.create`, `releases.save` aus `src/shared/contract/releases.ts`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-releases.md), Gruppe RE-2. Präfix der Operationen: `releases.*` (E146). `releases.save` wird geteilt (E116, Regel 2; R3 der Einordnung): Felder und Umfang ändern bleibt `releases.save`, das Veröffentlichen wird `releases.publish` mit eigener Vorschau.

**Entschieden (R1, E281):** Ein Release veröffentlicht nur der Mensch im Fenster; ein Agent bereitet es vor und liest die Vorschau. Anlegen, Ändern, Umplanen und das Abhaken eines Kriteriums gehen mit `control` (A11; R2 der Einordnung).

**Entschieden (R7, E282):** Ein Release absagen und ein veröffentlichtes noch ändern (Release Notes, Meldungen) darf nur der Mensch im Fenster. Ein abgesagtes wieder einplanen auch, weil es seine Absage aufhöbe (Auslegung, nicht eigens gefragt).

agenten-zugriff/44 steht als Blocker, weil es das Merkmal „nur der Mensch“ am Tor durchsetzt. Geteilte Dateien mit 14: `src/main/releases/`, `src/shared/contract/releases.ts`, `src/main/ipc/routes/releases.ts`; dazu `src/shared/releases/`.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und ändert nur Dateien unter `<Basisordner>/releases/plan/` dieses Ordners. Der Aufrufer nennt eine Version oder einen Dateinamen, nie einen Pfad.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern; Test mit `../` und einem Trenner im Dateinamen · manual
- [ ] Jede schreibende Operation verlangt `control` im Ordner der Wirkung und antwortet mit einem geschlossenen Grund. Hat sich eine der Dateien seit dem Lesen geändert (`hash`), schreibt sie keine (`changed`). Bricht das Schreiben ab, nimmt sie Geschriebenes zurück; was sich nicht zurücknehmen ließ, nennt die Antwort (`written`).
  - Prüfung: critical · Test je Art von Aufrufer; Test mit zwei gleichzeitigen Schreibern; Test mit einem Abbruch nach der ersten von zwei Dateien, mit und ohne fremde Änderung dazwischen · manual
- [ ] `releases.create` legt eine neue Datei an, samt Ordner, und überschreibt nie (`exists`).
  - Prüfung: critical · Test mit vorhandener Version und mit fehlendem Ordner · manual
- [ ] `releases.save` veröffentlicht nicht: Status „veröffentlicht“, `release_date` und `shipped` weist es für jeden Aufrufer mit `invalid-fields` ab, ebenso `releases.preview`. Die Prüfung steht vor `changedRelease`, nicht darin, weil `releases.publish` diese Felder selbst durch `changedRelease` schreibt. An einem veröffentlichten Release ändert es nur Meldungen und Release Notes (`released`).
  - Prüfung: critical · Test je Feld und Art von Aufrufer; Test: die Datei bleibt Byte für Byte gleich · manual
- [ ] Nur der Mensch sagt ab und ändert Veröffentlichtes (E282): `releases.save` weist für jeden Aufrufer außer `owner`, auch mit `control`, ab: den Status auf „abgesagt“ setzen, ein abgesagtes Release ändern (auch zurück auf „geplant“) und jede Änderung an einem veröffentlichten. Es antwortet mit demselben Grund, mit dem das Tor „nur der Mensch“ abweist (agenten-zugriff/44), und ohne Zugriffsanfrage. Die Prüfung steht im Handler, weil sie an Feld und Stand der Datei hängt und nicht an der Operation; enthält ein Aufruf mehrere Änderungen und ist eine davon gesperrt, schreibt er keine. `releases.preview` bleibt davon frei: Es schreibt nichts und zeigt den Diff jedem Aufrufer mit seiner Stufe (E281).
  - Prüfung: critical · Test je Fall und Art von Aufrufer: Grund, keine offene Anfrage im Register, Dateien Byte für Byte gleich; Test: `owner` darf alle Fälle, die das nächste Kriterium erlaubt; Test: `releases.preview` zeigt einem Aufrufer mit `see` den Diff derselben Änderungen · manual
- [ ] Was heute nur die Oberfläche hält, gilt für jeden Aufrufer, an einer Stelle (`changedRelease` in `src/shared/releases/write.ts`), durch die Vorschau, Speichern und Veröffentlichen gehen: An einem abgesagten Release ändert sich nur der Status, und nur zurück auf „geplant“ (D13); Name, Zieldatum, Umfang, Kriterien und Release Notes weist es ab (D15). Meldungen nimmt nur ein veröffentlichtes (D27). Es zählt nur, was den Wert ändert: Dieselben Werte noch einmal weisen die neuen Regeln nicht ab. Eine ungültige Kennung in den Meldungen bleibt an einem offenen Release `invalid-fields`.
  - Prüfung: critical · Unit-Test je Feld und Status; Test je Regel über die CLI, Vorschau und Speichern mit demselben Grund; die bestehenden Tests von `src/shared/releases/` laufen unverändert, bis auf den Fall aus `write.test.ts` unter „Tests, die sich ändern dürfen“ · manual
- [ ] Nur ein offenes Release (geplant oder in Arbeit) lässt sich veröffentlichen; ein abgesagtes oder veröffentlichtes weisen `releases.publish` und seine Vorschau mit einem geschlossenen Grund ab, vor jeder anderen Prüfung.
  - Prüfung: critical · Test je Status; die Datei bleibt Byte für Byte gleich · manual
- [ ] `releases.publish` nimmt das Release, das Datum, je offenem Ticket das Ziel oder „weglassen“ und den Stand aus der Vorschau (nächstes Kriterium). Der Kern rechnet `shipped` selbst aus dem Board (D5, D9); eine Liste vom Aufrufer nimmt er nicht. Nicht genannte offene Tickets weist er mit einem geschlossenen Grund ab, statt sie still wegzulassen. Er schreibt erst die Ziele, zuletzt das veröffentlichte Release. Ruft das Fenster, zählt der Kern dieselben Tickets wie heute der Dialog, auch solche, die nur in einem aktiven Worktree erledigt sind.
  - Prüfung: critical · Test: Ein nicht erledigtes Ticket kommt nie in `shipped`; Test mit einem Ziel, das schon veröffentlicht oder abgesagt ist; Test mit einem nicht genannten Ticket; Test mit offenem Fenster und einem Ticket, das nur im Worktree erledigt ist · manual
- [ ] Die Vorschau zum Veröffentlichen (`releases.preview-publish`) schreibt nichts. Sie nimmt Release, Datum und Ziele wie `releases.publish` und nennt die Diffs, `shipped`, die offenen Tickets ohne Ziel und ohne „weglassen“ und die nicht erfüllten Freigabekriterien (D29; sie sperren nicht). Dazu gibt sie einen Stand zurück: eine Kennung, die der Kern aus der Eingabe, dem `hash` des Releases und jeder Ziel-Datei und dem Stand jedes Tickets im lebendigen Umfang (erledigt, offen, verworfen) rechnet. Sie ist so gebaut, dass der Kern später je Release-Datei sagen kann, ob sie noch passt.
  - Prüfung: critical · Test: Ohne Änderung gibt dieselbe Eingabe denselben Stand; je geändertem Bestandteil einen anderen; Vergleich der Dateien vorher und nachher · manual
- [ ] `releases.publish` verlangt diesen Stand und rechnet ihn vor dem Schreiben neu. Weicht er ab, etwa weil sich eine der Dateien, der Umfang oder ein Ticket darin geändert hat oder die Eingabe eine andere ist als in der Vorschau, antwortet es mit `changed` und schreibt nichts (D8). Liegt es an einer Release-Datei, nennt die Antwort sie (`fileName`), wie `releases.save`; das Fenster zeigt sie heute an. Die Gründe haben eine feste Folge: das Release ist nicht offen, dann `changed`, dann „offenes Ticket nicht genannt“. Ein nach der Vorschau wieder geöffnetes Ticket ergibt darum immer `changed`; „nicht genannt“ kommt nur, wenn schon die Vorschau das Ticket ohne Ziel zeigte. Das Fenster geht denselben Weg.
  - Prüfung: critical · Test: Ein Ticket wird nach der Vorschau wieder geöffnet, genau `changed`; Test: Eine Ziel-Datei ändert sich nach der Vorschau, die Antwort nennt sie; Test: anderes Datum oder Ziel als in der Vorschau; Test: ein Ticket, das schon in der Vorschau ohne Ziel stand; Test ohne Stand: `invalid-input` · manual
- [ ] `releases.publish` trägt das Merkmal „nur der Mensch“ (A23, E281); ein anderer Aufrufer bekommt auch mit `control` einen geschlossenen Grund und keine Zugriffsanfrage.
  - Prüfung: critical · Test je Art von Aufrufer; Kommentar im Ticket · manual
- [ ] Geht das Ziel in Minimaps Datenordner, gilt die Regel aus agenten-zugriff/65 (E278): Für jeden Aufrufer außer `owner` antwortet die Operation wie bei einem Ordner außerhalb der Umgebung und schreibt nichts.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Operation eine Zeile mit Probe; Vergleich des Datenordners vorher und nachher · manual
- [ ] Die Ansicht „Releases“ arbeitet unverändert: anlegen, einplanen, Seite bearbeiten, Kriterien, Release Notes, Meldungen und „Veröffentlichen …“.
  - Prüfung: standard · Bestehende Tests der Ansicht laufen, bis auf die Fälle unter „Tests, die sich ändern dürfen“; die Journey `release-anlegen` läuft unverändert · manual

## Tests, die sich ändern dürfen

Nur die Fälle dieser drei Dateien, jeder mit dem neuen Test für dasselbe Verhalten. Alle anderen bleiben, wie sie sind.

**`tests/unit/shared/releases/write.test.ts`**, ein Fall, weil er heute Meldungen an einem Release in Arbeit schreibt:

| Fall | Neuer Test für dasselbe Verhalten |
| --- | --- |
| „changedRelease: Felder“, `it.each` „%s: ändert nur seine Zeilen, auch mit CRLF und BOM“, Zeile `follow_ups` | In derselben Datei: `follow_ups` an der veröffentlichten Quelle ändert nur seine Zeilen, mit LF und mit CRLF und BOM, Zeichen für Zeichen wie bisher. Dazu je ein Test, dass ein geplantes, ein begonnenes und ein abgesagtes Release dieselbe Änderung abweist |

Zwei weitere Fälle derselben Datei bleiben unverändert und grün: „gleiche Werte und eine leere Änderung lassen die Datei Zeichen für Zeichen gleich“ (die Meldungen ändern sich nicht) und „eine Kennung in follow_ups ohne Bereich ergibt invalid-fields“ (der ungültige Wert wird zuerst abgewiesen). Rot werden sie nur, wenn die Regel nach dem genannten Feld fragt statt nach der Änderung.

**`tests/unit/renderer/src/components/workflow/releases/PublishReleaseDialog.test.ts`**, fünf Fälle, weil sie den Weg über `releases.preview` und `releases.save` festhalten. Der Helfer `openPublish` beantwortet dafür die Anfragen zu `releases.preview-publish` und `releases.publish` und sammelt in `saved` die Eingabe von `releases.publish`. Die neuen Fälle stehen in derselben Datei:

| Fall | Neuer Test für dasselbe Verhalten |
| --- | --- |
| „Die Freigabekriterien (D29)“: „sperrt nicht: Mit offenen Kriterien wird genauso veröffentlicht“ | Mit offenen Kriterien geht `releases.publish` einmal hinaus, mit Release, Datum, Zielen und dem Stand der Vorschau, und der Dialog schließt |
| „Das Datum (D4)“: „schreibt das gewählte Datum“ | Vorschau und `releases.publish` bekommen beide das gewählte Datum |
| „Diff und Schreiben“: „zeigt alle betroffenen Dateien und schreibt sie in einem Aufruf, das veröffentlichte zuletzt“ | Der Dialog zeigt die Diffs der Vorschau in ihrer Folge, das veröffentlichte zuletzt, und schreibt vor dem Knopf nichts. Danach geht ein Aufruf hinaus: ein Ticket mit Ziel, eines mit „weglassen“, der Stand der Vorschau, keine Liste `shipped`. Was der Fall über die geschriebenen Felder und die Folge der Dateien sagte, prüft ein Test von `releases.publish` am Kern |
| „Diff und Schreiben“: „ruft im ganzen Ablauf nur `releases.*` auf (D25)“ | Dieselbe Prüfung über alle Funktionen der API; erlaubt sind genau die Vorschau zum Veröffentlichen und das Veröffentlichen |
| „Die Dateien haben sich geändert (D8)“: „hat sich das Ziel geändert, ist nichts geschrieben; der neue Diff gilt dem neuen Stand“ | `releases.publish` antwortet `changed` mit der Ziel-Datei: Der Dialog bleibt offen und nennt sie mit demselben Satz. Nach dem neuen Stand holt er eine neue Vorschau, und der zweite Aufruf trägt deren Stand. Dass nichts geschrieben ist und das Ziel seine neuen Einträge behält, prüft ein Test am Kern |

Zwei weitere Fälle hängen nur am Helfer und bleiben im Wortlaut gleich: „ist das Ziel nicht mehr offen oder kommt ein offenes Ticket dazu, steht wieder die Auswahl da“ und „ist die Seite fest: kein Knopf, keine Felder, der Fokus auf der Überschrift“.

**`tests/unit/main/ipc/routes/releases.test.ts`**, ein Fall, weil das Fenster einen dritten schreibenden Eintrag bekommt:

| Fall | Neuer Test für dasselbe Verhalten |
| --- | --- |
| „nur Fenster; nur Anlegen und Schreiben ändern etwas“ | Derselbe Test mit `create`, `save` und `publish` als schreibenden Einträgen; die Vorschau zum Veröffentlichen steht unter den lesenden |

`tests/unit/main/releases/releases.test.ts` bleibt unverändert, auch „taugt eine von zwei Änderungen nicht, schreibt es keine“: Der Fall schickt `releaseDate` an `save` und erwartet `invalid-fields`, denselben Grund wie die neue Regel. Bekommt ein Helfer dieser Dateien neue Bausteine, etwa das Tor, ist das keine Änderung eines Falls.

## Comments

- 2026-12-25 (Entscheidung des Nutzers, `release-absagen`): R7 ist beantwortet (E282): Absagen und Ändern eines veröffentlichten Releases nur der Mensch im Fenster. Das Kriterium dazu galt „bis zur Antwort“ und gilt jetzt fest; was es verlangt, ist gleich. Das Wiedereinplanen eines abgesagten bleibt darin als Auslegung.
- 2026-12-25 (Nachprüfung EIN284-2): Die Ausnahme galt nur für `write.test.ts`; fünf Fälle in `PublishReleaseDialog.test.ts` und einer in `ipc/routes/releases.test.ts` konnten nicht grün bleiben. Mit einer Probe ausgeführt und wieder entfernt: Weist der Store des Fensters das Veröffentlichen über `releases.preview` und `releases.save` ab, werden sieben von 451 Tests mit „releases“ im Pfad rot, alle im Dialog; zwei davon hängen nur am Helfer. Der Fall der Route ist am Code gelesen. Beim Zuordnen fielen zwei Lücken auf: Der Grund für `release_date` und `shipped` fehlte (jetzt `invalid-fields`, wie ein bestehender Test erwartet), und `changed` aus `releases.publish` nannte die Datei nicht, die der Dialog heute zeigt.
- 2026-12-25 (Nachprüfung R7): `releases.preview` ist aus dem Kriterium zu R7 heraus. Es schreibt nichts, die Tabelle sagt „jeder mit Stufe“, und E281 lässt einen Agenten die Vorschau lesen; die offene Frage gilt nur dem Schreiben.
- 2026-12-25 (EIN284-2): Kriterium zu `changedRelease` war so nicht erfüllbar: D27 dort und zugleich unveränderte Tests. Mit einer Probe ausgeführt und wieder entfernt: Fragt die Regel nur, ob `follow_ups` genannt ist, werden drei der 49 Fälle in `write.test.ts` rot; fragt sie nach dem geänderten Wert und nach der Prüfung der Werte, nur einer. Die Regeln zum abgesagten Release (D13, D15) machten in derselben Probe keinen Fall rot (453 Tests in 29 Dateien mit „releases“ im Pfad). Darum steht die Fassung mit einer Ausnahme im Kriterium.
- 2026-12-25 (EIN284-3): `releases.publish` konnte `changed` nicht erkennen, weil die Eingabe nichts aus der Vorschau trug. Neu ist der Stand; das Kriterium ist geteilt und legt die Folge der Gründe fest. Der Dienst prüft den `hash` beim Schreiben weiter selbst.
- 2026-12-25 (R7, offen): Absagen ging bisher mit `control`, Meldungen und Release Notes an einem veröffentlichten auch. E281 nennt beides nicht; bis der Nutzer antwortet, gilt das Engere (neues Kriterium). Ein abgesagtes wieder einzuplanen ist hier mitgemeint, weil es die Entscheidung des Menschen aufhöbe (Auslegung). Antwortet er mit ja, entfällt nur dieses Kriterium.
- 2026-12-25 (EIN284-4): E281 steht jetzt auch in der Zeile der Entscheidungen.

- 2026-12-25: Der Nutzer hat R1 im Leitstand beantwortet (`release-veroeffentlichen`, Empfehlung angenommen): Nur er veröffentlicht, im Fenster. Entscheidung E281; das Kriterium zu `releases.publish` verweist darauf statt auf die offene Frage.
- 2026-12-25: Angelegt nach Pull Request #284 (Einordnung der Releases). Ohne Fenster kennt das Board keine Worktrees (Grenze aus workflow-board/67): Was die CLI als erledigt zählt, kann weniger sein als im Fenster. Die Vorschau nennt `shipped`, damit das nicht still geschieht.

# Akteure, Teams und Nutzerperspektiven

Konzept für eine weitere Discovery im [Produktstudio](../../../docs/produktstudio.md). Der [gemeinsame Clickdummy](../../design-studio/prototype/produktstudio-gesamt/README.md) spielt die folgenden Fragen an einem fiktiven Wareneingang durch. [Design Studio 28](../../design-studio/issues/28-idee-bis-zur-zweiten-version.md) behält seinen eigenen Umfang.

## Welches System betrachten wir gerade?

Im Studio entwerfen Menschen und KI-Teammitglieder eine Anwendung für den Wareneingang. Innerhalb der Anwendung treffen andere Beteiligte aufeinander. Wer die Systemgrenze verschiebt, ändert die Sicht auf ihre Rollen.

| Beteiligter | Im Produktstudio | Im Modell des Wareneingangs |
|---|---|---|
| Alex | KI-Teammitglied, moderiert die Discovery | Übernimmt in der Probe die Sicht der Fachkraft |
| Jan | Fachlicher Prüfer im Workshop | Übernimmt im Betrieb die Abnahme einer Lieferung |
| Mira | Persona, auf Wunsch in der Sitzung ansprechbar | Repräsentiert die Sicht einer Fachkraft während der Frühschicht |
| Scanner S4 | Testgegenstand mit vorgegebenem Verhalten | Maschine, die Artikelnummer und Scan-ID meldet |
| Warenwirtschaft | Simulierte Gegenstelle | Externes System, das die Buchung bestätigt oder ablehnt |

Alex bleibt in Interview, Inbox und auf dem Board derselbe Agent. Der [Entwurf der Laufzeit](agent-runtime.md) trennt diese Identität von seinen Rollen, Ausführungen und Freigaben. Ein Beteiligter kann in mehreren Sichten vorkommen. Für jede Beteiligung halten wir fest, um welches System, welchen Ablauf, welchen Schritt und welche Rolle es geht. Ein Scanner ist aus Sicht der Anwendung extern. Betrachtet das Team die gesamte Lagertechnik, kann derselbe Scanner innerhalb der Systemgrenze liegen.

## Entscheidungen der Entwurfsrunde

1. **Identität und Rolle trennen.** Menschen, KI-Teammitglieder, Maschinen und Systeme lassen sich als Akteure erfassen. Der jeweilige Zusammenhang bestimmt ihre Rolle.
2. **Gruppen und Teams getrennt pflegen.** Gruppen fassen nach Merkmalen zusammen. Teams haben ein gemeinsames Ziel und vergeben Rollen. Dieselbe Identität kann in mehreren Gruppen und Teams auftauchen. Die Gruppe „Im Lager“ umfasst Jan und den Scanner. Im Team „Wareneingang“ verantwortet Jan die Abnahme, der Scanner die Erfassung.
3. **Zwei Formen der Teilnahme zulassen.** Beim Perspektivwechsel bleibt Alex als Urheber sichtbar. In der zweiten Form tritt „Mira · Simulation“ als eigener Gesprächspartner auf. Die Persona bleibt in beiden Fällen dieselbe. Ein Rollenwechsel erteilt keine technischen Rechte.
4. **Technische Gegenstellen beschreiben und simulieren.** Festgelegte Antworten, Fehler und Verzögerungen gehören zum Szenario. Das Modellieren einer Maschine öffnet keine Verbindung zu einem Gerät.
5. **Research am Material nachvollziehen.** Die erste Methodenkette führt vom Interview und der Beobachtung über Affinity Mapping und Journey Map zum Usability-Test. Eine Erkenntnis lässt sich auf ihre Ausgangsnotizen zurückführen und als Feedback für eine weitere Version formulieren.
6. **Zwei Einstiege zur gleichen Sammlung anbieten.** Forschungsnotizen entstehen direkt an der Persona oder im Research-Pool. Sie können zunächst ohne Zuordnung bleiben und später für mehrere Personas relevant sein.

## Was eine Persona über ihre Quellen verrät

Mira steht für eine angenommene Nutzerperspektive. Eine tatsächlich befragte Person erhält ein Fallkürzel. Ihre Aussage und die spätere Interpretation des Teams bleiben getrennt. Auch eine plausible Aussage der simulierten Mira ist eine Annahme. Sie erhöht weder die Zahl der Interviews noch die Zahl der beobachteten Fälle.

| Methode | Was die Person im Studio festhält | Was in den nächsten Schritt mitgeht |
|---|---|---|
| Interview | Wortlaut, Quelle und Situation | Eine zitierbare Aussage mit eigener Kennung |
| Beobachtung | Sichtbare Handlung, Zeitpunkt und Kontext | Eine Beschreibung ohne unterstelltes Motiv |
| Affinity Mapping | Gemeinsamkeiten und Unterschiede zwischen Notizen | Ein benanntes Thema und eine überprüfbare Hypothese |
| Journey Map | Ziel, zugehörige Aussagen, Beobachtungen und offene Hypothese je Schritt | Eine Aufgabe, an der sich die Vermutung prüfen lässt |
| Usability-Test | Aufgabe, Variante, Szenario, beobachtetes Verhalten und Ergebnis | Eine neue Notiz, die eine Vermutung stützen oder widerlegen kann |

Die Persona verknüpft Originalnotizen. Mehrere Personas können auf dieselbe Quelle verweisen. Wenn ein Team die Notiz umgruppiert, bleibt der Wortlaut erhalten. Ein Bezug zu zwei Personas zählt weiter als eine Beobachtung.

Eine direkt an der Persona erfasste Notiz hat bereits eine Zuordnung. Beide Ansichten verweisen auf dasselbe Material. Löst das Team die letzte Zuordnung, bleibt die Quelle im Research-Pool unter „Ohne Persona“ auffindbar.

## Eine Annahme über mehrere Versionen

Miras erste Version enthält die Annahme, dass ein Ton einen zweiten Scan verhindert. I-01 gibt einen Hinweis darauf. B-02 beschreibt einen zweiten Scan bei ausstehender Bestätigung. Daraus allein lässt sich kein Motiv ablesen. In B-05 ist der Ton hörbar und die Person scannt erneut. Dieser Gegenbeleg spricht gegen die ursprüngliche Verallgemeinerung.

Im [Entwurf](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#entwurf) kann die kreative Leitung die Annahme auf eine bestimmte Situation einschränken, zwei Erklärungen nebeneinanderstellen oder die Änderung zurückstellen. Eine Zuordnung bewertet immer die Beziehung einer Quelle zu einer konkreten Aussage. B-05 kann v1 widersprechen und für eine neue Hypothese lediglich Kontext liefern.

Der [Vergleich](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#freigabe) stellt Änderungen zuerst dar. Eine Wiederherstellung beginnt einen neuen Entwurf. Die freigegebenen Versionen bleiben unverändert.

| Im Projekt sichtbar | Lokal pro Umgebung |
|---|---|
| Freigegebenes Profil mit Annahme und Version | Offener Entwurf, unveröffentlichte Alternativen |
| Bestätigter Vertrauensgrad und Entscheidungsgrund | Belege, Zuordnungen, lokale Einschätzung und nächste Testidee |

Ein Teammitglied ohne lokale Belege kann den freigegebenen Stand verwenden. Die fehlenden Quellen sind eine Aussage über seinen Rechner. Der Vertrauensgrad der Version ändert sich dadurch nicht.

## Zwei Ursachen, ein sichtbarer Fehler

Der Bestand steigt um zwei, obwohl nur ein Artikel vorliegt. Dafür gibt es zwei mögliche Ursachen.

| Versuch | Eingabe | Beobachtung | Konsequenz für den nächsten Entwurf |
|---|---|---|---|
| Technische Wiederholung | Ein Tastendruck liefert zweimal dieselbe Scan-ID. | In A entstehen zwei Buchungen. B erkennt die Wiederholung. | Doppelt zugestellte Meldungen dürfen die Menge nur einmal erhöhen. |
| Erneute Nutzeraktion | Die Antwort dauert fünf Sekunden. Die Person drückt zweimal. | In A entstehen zwei Scan-IDs. B sperrt den zweiten Druck bis zur Antwort. | Sichtbare Rückmeldung prüfen. Kann die Person trotzdem zwei echte Artikel zügig buchen? |

Im Clickdummy kombiniert B beide Maßnahmen. C prüft nur die Scan-ID. D zeigt nur den Wartestatus. Die offene Frage lautet, ob bereits ein gut sichtbarer Zwischenstand genügt oder ob die Sperre bei der Arbeit stört.

## Rückweg in die Ideation

Der lokale Erkenntnisentwurf kann Nutzerziel, Schritt, Hypothese, Quellenkennungen und Prüfaufgabe verbinden. Ins Feedback gelangt nur der bewusst freigegebene Wortlaut. Die Person wählt aus, was sie in die nächste Runde mitnimmt. Rohnotizen werden nicht automatisch an einen Agenten übergeben.

Beispiel für einen nächsten Versuch: „Zeige nach dem Scan sofort, welcher Artikel noch auf Bestätigung wartet. Lass den nächsten Artikel zu. Spiele eine verzögerte Antwort und dieselbe Scan-ID zweimal durch. Prüfe danach, ob der angezeigte Bestand stimmt.“

## Offene Fragen

- Soll eine Persona je Nutzungssituation eigene Ziele erhalten, etwa unter Zeitdruck oder während der Einarbeitung?
- Wann bevorzugen wir eine enger formulierte Annahme und wann sollen konkurrierende Erklärungen getrennt weiterverfolgt werden?
- Welche Originalnotizen dürfen das Team, einzelne Personen und simulierte Akteure jeweils einsehen? Für echte Research-Daten sind Zugriff, Einwilligung, Aufbewahrung und Löschung vorab zu klären.

## Zugehörige Discovery

Die [Identität und Agentenbindung](../issues/39-identitaet-und-agenten.md), [Teamrollen](../issues/40-gruppen-und-teams.md), [Persona-Simulation](../issues/41-persona-perspektive.md) und [technischen Gegenstellen](../issues/42-systeme-und-maschinen.md) lassen sich am selben Wareneingang prüfen. Für [Nutzungssituationen und Datenschutz](../issues/51-kontext-und-datenschutz.md) gilt bis zur Klärung die lokale Trennung aus A8 und A11.

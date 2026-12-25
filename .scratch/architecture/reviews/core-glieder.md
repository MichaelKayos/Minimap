# Befunde: Erlaubnisliste der core-Glieder (erweiterungen/63)

Geprüft und gegengeprüft am 25. Dezember 2026 durch die Review-Sitzung. Merge `a730e4c74`, Branch `pr-369/stand`. Kein P0, kein P1. **Behebung:** GLIEDER-1 und 2 behoben mit `54c4d87b3`, nachgeprüft und gegengeprüft: alle 15 nachgestellten Umgehungen sind rot. W- und A-Nummern im Text sind die Nummern der beiden Prüfer (Wächter, Angreifer).

**Kriterien:** Am Code belegt; „Das Verhalten im Fenster ist unverändert“ wartet auf die betroffenen Journeys. Bei allen 14 Haupt-Teilen stimmen erklärte Glieder und Liste überein (130).

## GLIEDER-1. P2 · Die Regel scheitert nicht immer, wenn sich eine Schnittstelle nicht auflösen lässt: `core.ports` als Ganzes ergibt dann null Glieder

**Stelle:** tests/lint/core-glieder.test.ts:108-111, 121, 134 (Zusage im Kopf Zeile 9-10)

**Befund:** Der Merge schreibt neu in den Kopf: „lässt sich ein Teil nicht auflösen, scheitert die Prüfung“. Das gilt für `core` als Ganzes und für einen unlesbaren Typ von `ports`, in zwei Fällen aber nicht.
(a) Ist die Schnittstelle hinter `CoreContext<Name>` nicht lesbar (Typalias, Import über `export *`), liefert `all()` nur `[WHOLE]`. `core.ports` als Ganzes und `{ core: { ports } }` filtern danach auf `ports.` und werfen `WHOLE` weg.
(b) Stehen zwei `CoreContext<…>` in der Datei und nur eine ist auflösbar, fällt die andere in `declaredMembers` still weg (`: []`).
Nachgestellt mit einer Kopie der Regel: `(r,{core}:CoreContext<Fremd>)=>f(core.ports)` mit `Fremd` aus './fehlt' ergibt Glieder [] und verboten []. `{core:{ports}}` ergibt dasselbe. Zwei Kontexte, einer davon fehlend, ergeben nur [registry] und verboten []. Am echten system-monitor: `MonitorCore` als `type` statt `interface`, dazu `alle: core.ports`, ergibt forbidden [] und unused [].
Heute ist nichts verdeckt: Je Erweiterung stimmt die Liste genau mit den `fields` des Haupt-Teils überein (130 von 130). Die Filterzeilen gab es schon vor dem Merge. Er berührt sie, weil er die Zusage macht.
Schon vorher unsichtbar und vom Ticket nicht verlangt: der ganze Kontext an eine Hilfsfunktion (`hilfe(context)`), `provides: hilfe` aus einer anderen Datei, `context['core']` und `{ own, ...rest }`.

**Gegenprüfung** (nachgestellt): Kopie der Regel unter proben/core-glieder-63/gegen/p.ts. `CoreContext<Fremd>` (Import aus './fehlt') mit `f(core.ports)`: Glieder [], verboten []. `{ core: { ports } }` und ein lokaler Typalias ergeben dasselbe. Kontrolle `f(core)`: WHOLE wird gemeldet. Zwei Kontexte, einer davon nicht auflösbar: nur [registry], verboten []. Die Filterzeilen und `: []` gab es schon vor dem Merge. Der Merge schreibt aber in den Kopf „lässt sich ein Teil nicht auflösen, scheitert die Prüfung“ und hat genau diese Auflösung umgebaut, also zählt der Befund. Heute verdeckt er nichts: Bei allen 14 Haupt-Teilen stimmen erklärte Glieder und Liste überein. Kein Kriterium ist verfehlt, der verlangte Fall (importierte Schnittstelle) greift. Deshalb P2.

**Vorschlag:** In `declaredMembers` für jeden nicht gefundenen Namen `WHOLE` liefern statt `[]`. In `accessAt` und `patternMembers` `WHOLE` beim Filtern auf `ports.` behalten. Je eine Probe dazu. Einfacher und dichter: zusätzlich `fields` des Haupt-Teils (von `satisfies CoreFields<…>` vollständig verlangt, von `coreFields` zur Laufzeit als Auswahl genutzt) mit `ALLOWED` vergleichen. Das deckt auch den ganzen Kontext und Hilfsdateien ab.

## GLIEDER-2. P2 · `docs/ereignisse.md` sagt weiter „Wer Ereignisse der Workflows lesen darf, darf eingreifen“ und verweist auf den berichtigten Absatz, der das Gegenteil sagt

**Stelle:** docs/ereignisse.md:267 (gegen docs/erweiterungs-api.md:283)

**Befund:** Zitat Zeile 267: „Wer Ereignisse der Workflows lesen darf, darf eingreifen. Referenz: erweiterungs-api.md#eingriffe-in-workflows-architecture136“. Der verlinkte Absatz sagt seit diesem Merge: „Lesen erlaubt noch keinen Eingriff“, mit Freigabe je Lauf nach ADR 0040. Der Satz stand schon vorher dort, und das Kriterium nennt nur `docs/erweiterungs-api.md`. Erst der Merge macht die beiden Dokumente widersprüchlich.

**Gegenprüfung** (nachgestellt): docs/ereignisse.md:267 sagt „Wer Ereignisse der Workflows lesen darf, darf eingreifen“ und verweist auf den Absatz, der seit dem Merge „Lesen erlaubt noch keinen Eingriff“ sagt. ADR 0040 trennt beide Rechte. Der Satz stand schon vorher da (Blame 19.12.) und war gegen ADR 0040 schon falsch. Der Merge berührt ihn, weil er das verlinkte Ziel umdreht und die Dokumente sich seither widersprechen. Das Kriterium nennt nur docs/erweiterungs-api.md, also kein verfehltes Kriterium, P2.

**Vorschlag:** Den Satz in `docs/ereignisse.md` durch einen Halbsatz zur Freigabe je Lauf (ADR 0040) ersetzen.

## Widerlegt

- Die Regel meldet ein erklärtes Glied nicht, wenn index.ts es nicht selbst liest oder den ganzen Kontext weitergibt. Technisch nachgestellt: `terminals` in GitCore und `fields` ohne Zugriff ergibt forbidden [] und unused [], `hilfe(context)` ergibt []. Als Befund zu diesem Merge hält es nicht. Die Regel liest laut Kopfkommentar seit jeher Zugriffe in index.ts, nicht Erklärungen. Der Merge hat `readCore` und `coreMembers` in diesem Punkt nicht geändert und nichts anderes zugesagt. Das Kriterium verlangt nur das Auflösen importierter Schnittstellen, und das ist erfüllt. Heute ist nichts verdeckt: Alle 14 Teile stimmen überein. Es ist eine ältere Lücke außerhalb des Tickets. Der Abgleich von `declaredMembers` mit `ALLOWED` taugt als Vorschlag zur Behebung von W1, ist aber kein eigener Befund.

## Zu GLIEDER-1 mitnehmen

Auch Argumente von `CoreContext`, die kein einfacher Name sind (`K & { … }`, `{ … }`), fallen still weg, und von gleichnamigen Schnittstellen zählt nur die erste. Beides ist nachgestellt.

## GLIEDER-N1. P2 · Der Abschnitt „Stand nach #352“ trennt eine Liste von ihrem Abschnitt

**Stelle:** .scratch/architecture/research/einordnung/e-host-dienste.md:319-327, neu mit `54c4d87b3`. Die Liste „Was #351 sonst an der Fläche der Erweiterungen ändert“ steht jetzt unter der Überschrift zu #352.

**Vorschlag:** Den Abschnitt hinter die Liste verschieben, vor „## 3“.

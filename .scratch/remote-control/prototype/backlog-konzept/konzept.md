# Backlog am Handy: Konzept

Stand 27.12.2026 · Vom Nutzer am 27.12.2026 bestätigt (E1 bis E10, zusammen mit [features.md](features.md)), nach Ausprobieren des Clickdummys · Annahmen sind als solche markiert · [Clickdummy](clickdummy/index.html) · [Bilder](bilder/index.html)

## Ziel

Man sieht schnell, was als Nächstes zu tun ist, und hält die eigenen Pull Requests in einer Ordnung, die man selbst festlegt.

## Entscheidungen des Nutzers

- **E1 · Inhalt:** Das Backlog besteht aus Pull Requests und Features, sonst nichts. Pull Requests sind die erste Ansicht und kommen zuerst. Beide nutzen dieselbe Listenkomponente.
- **E2 · Ordnung:** Vorgabe ist die letzte Aktivität, dazu die eigene Reihenfolge und „Nach Aufbau“ (E9).
- **E3 · Baum:** Pull Requests stehen als Baum. Wer unter wem steht, legt der Nutzer durch Ziehen fest. Das ordnet nur die Liste und ändert nichts in Git.
- **E4 · „Braucht dich“:** Vier Fälle, siehe K3. Die Zeile nennt den Grund.
- **E5 · Schalter:** „Braucht dich“ mit Zahl steht über der Liste und filtert sie. Kein eigener Abschnitt, jeder Pull Request steht genau einmal da.
- **E6 · Zeile:** Zwei feste Zeilen, eine dritte nur bei Besonderem.
- **E7 · Merge:** Am Handy nur im geöffneten Pull Request, mit Bestätigung, als eigenes späteres Ticket.
- **E8 · Erledigtes:** Gemergte und geschlossene Pull Requests stehen nur unter dem Filter „Erledigt“, die neuesten zuerst, ohne Baum.
- **E9 · Baum nach Aufbau:** Zusätzlich zum eigenen Baum gibt es einen, der aus Git kommt: Jeder Pull Request steht unter dem, in dessen Branch er geht.
- **E10 · Sprache:** Die Oberfläche spricht nicht von „PRs“ oder „Pull Requests“, sondern von „Arbeit“ (Nutzer: „Wir wollen nicht von PRs reden, lieber von Fortschritt oder Arbeit“). Gewählt ist „Arbeit“. Dieses Konzept sagt weiter Pull Request, weil es den Gegenstand für den Bau eindeutig benennt. Auch die übrigen Fachwörter aus Git werden in Liste und Knöpfen einfacher (K11).

## Was das an früheren Beschlüssen ändert

| Bisher | Neu |
| --- | --- |
| Fünf Gruppen nach Status als Vorgabe (`idee-bis-pr.md`, 7 und 46; 19, 48) | Baum nach letzter Aktivität |
| Filter nach Status und CI (48) | entfallen; es bleiben Sortierung, „Braucht dich“ und Stufe |
| Sortierung „älteste zuerst“ (48) | entfällt |
| CI und Blocker in jeder Zeile als Wort (279) | nur in der dritten Zeile, wenn sie das Wichtigste sind. Symbol und Badge aus 279 bleiben. |
| Kopf des geöffneten Pull Requests gleich hoch (279) | zeigt den vollen Titel und wird bei langen Titeln höher (K7) |
| Branches ohne Pull Request unter der Liste (`idee-bis-pr.md`, 30; 34) | entfallen am Handy |
| „Braucht dich“: Frage des Autopiloten oder rote CI (39 im Plan, 42) | vier Fälle (K3) |
| „Kein Merge vom Handy“ (`ausbau.md`, 5) | Merge mit Bestätigung (K8). Freigaben und Kommentare auf GitHub bleiben ausgeschlossen. |
| Drei Bereiche Feature-Backlog, Planung, Arbeitsstände (Entwurf in #387) | zwei Ansichten: „Arbeit“ (Pull Requests) und „Features“ |

280 (Abgleich im Kopf) bekommt einen dritten Symbol-Knopf dazu; `ScreenTop.vue` sieht bisher höchstens zwei Aktionen vor. 213 bis 215 (letzter Stand sofort, Filter am Gerät) und 208 (Projektwahl) gelten unverändert.

**Folge für 279:** Alle 28 offenen Pull Requests auf GitHub waren am 27.12.2026 nachmittags Entwürfe; ihre Zahl ändert sich laufend (abends 19). Ihr Symbol ist deshalb überall grau, Farbe bringen vorerst Badge und „Braucht dich“.

## Prüfbare Punkte

### K1 · Gemeinsame Liste

- [ ] Eine Komponente zeigt Einträge als Baum, mit Auf- und Zuklappen, Ziehen, Menü „⋯“, Sortierung und Schalter. Sie weiß nichts über Pull Requests; Zeileninhalt und Aktionen bekommt sie übergeben.
- [ ] Die Ansicht der Pull Requests ist ihre erste Verwendung. Zwischen den Ansichten wechselt ein Pill-Knopf, der erste in der Reihe über der Liste (Nutzer, 27.12.2026). Er erscheint erst, wenn es die Ansicht „Features“ gibt.
- [ ] Die Knöpfe dieser Reihe passen bei 390 px nebeneinander. Dafür heißt die gewählte Sortierung im Knopf kurz „Aktivität“, „Eigene“ oder „Aufbau“.
- [ ] Oben rechts im Kopf steht ein Symbol-Knopf „Alles zuklappen“, links neben Abgleichen und Idee (Nutzer, 27.12.2026). Danach stehen nur noch die obersten Einträge da; ein zweiter Tipp stellt den Stand davor wieder her. Jede Ansicht hat ihren eigenen Stand, „Nach Aufbau“ ebenso. Zugeklapptes nennt weiter, wie viel darunter den Nutzer braucht.
- [ ] In gefilterten Listen ohne Baum ist der Knopf gesperrt, aber er behält seinen Platz: Die anderen Knöpfe springen nicht.

### K2 · Sortierung

- [ ] Vorgabe ist „Letzte Aktivität“. Für einen Baum zählt das Neueste in ihm; Geschwister sind nach derselben Regel geordnet.
- [ ] „Meine Reihenfolge“ zeigt die von Hand gelegte Ordnung, auch unter Geschwistern. Neue Pull Requests stehen darin oben (Annahme).
- [ ] Sortierung, Schalter und Stufe merkt sich das Gerät.

### K3 · Braucht dich

- [ ] Markiert ist ein Pull Request genau dann, wenn einer dieser Gründe gilt, der erste in dieser Folge steht da:
  1. Der Autopilot oder eine Session dazu wartet auf eine Antwort oder Freigabe.
  2. Die CI ist rot, und niemand arbeitet daran.
  3. Er hat einen Konflikt mit seiner Basis, und niemand arbeitet daran.
  4. Er ist fertig: Stufe Review, CI grün, kein Konflikt, nicht blockiert, niemand arbeitet daran. Ein Entwurf heißt dann „Bereit zur Prüfung“, sonst „Fertig zum Übernehmen“ (Annahme zur genauen Regel).
- [ ] Die Zahl am Reiter, die Zahl im Schalter und die markierten Zeilen meinen dieselben Pull Requests. Die Zahl am Reiter zählt wie bisher alle Projekte, der Schalter das gewählte.
- [ ] Der Schalter zeigt nur diese, das am längsten Wartende zuerst, ohne Baum. Wartet nichts, fehlt er.
- [ ] Ist ein Baum zugeklappt, nennt seine oberste Zeile, wie viele darunter den Nutzer brauchen.
- [ ] Ist unbekannt, ob ein Konflikt besteht, steht nichts da.

### K4 · Zeile

- [ ] Immer: Symbol des Status, Titel in genau einer Zeile, sonst gekürzt (Nutzer, 27.12.2026), darunter Nummer, Stufe als Badge und letzte Aktivität; in „Nach Aufbau“ statt der Aktivität das Ziel (K10).
- [ ] Dritte Zeile mit höchstens einer Angabe: braucht dich mit Grund, sonst blockiert durch, sonst Autopilot oder Session arbeitet, sonst wartet auf Autopilot.
- [ ] Ticketzahl, sonstige CI, Git-Basis und Wortlaut der Frage stehen nur im geöffneten Pull Request.
- [ ] In einer gefilterten Liste ohne Baum nennt ein Kind klein seinen übergeordneten Pull Request.
- [ ] Bei 320 px bleibt der Titel auch auf der tiefsten Ebene lesbar; im eigenen Baum wächst der Einzug ab der fünften Ebene nicht weiter.

### K5 · Ziehen und Baum

- [ ] Langes Drücken hebt eine Karte samt ihren Kindern an. Sie behält ihren ganzen Inhalt und hängt dort am Finger, wo er sie gegriffen hat; mitgezogene Kinder stehen als Zahl dabei. (Nutzer, 27.12.2026: Verliert sie ihren Inhalt, verwirrt das.)
- [ ] Beim Ziehen rutschen die Zeilen auseinander: Es ist immer genau eine Lücke in der Höhe der Karte offen, und dorthin fällt sie. Der alte Platz schließt sich. (Nutzer, 27.12.2026: „die items sollten auch auseinander sliden um platz zu machen“)
- [ ] Sortieren ist der einfache Fall und geht an jeder Stelle, auch über der Mitte einer Zeile. Unterordnen braucht eine Pause von etwa einer halben Sekunde über der Mitte; dann hebt sich die Zeile hervor und die Karte rückt ein.
- [ ] Die Lücke liegt auf der Ebene, auf der die Karte landet. Zwischen zwei Ebenen entscheidet, ob die Karte von oben oder von unten kommt. Wechselt sie dabei den übergeordneten Pull Request, steht „Unterordnen“ oder „Herauslösen“ an ihr.
- [ ] Wohin die Karte fällt, richtet sich nach den Plätzen beim Anheben, nicht nach den rutschenden Zeilen: Bei ruhigem Finger springt die Lücke nicht hin und her.
- [ ] Ziehen geht in „Letzte Aktivität“ und „Meine Reihenfolge“. Wer in „Letzte Aktivität“ eine Rangfolge legt, landet in „Meine Reihenfolge“; beim ersten Mal beginnt sie mit der Folge, die gerade zu sehen war. In gefilterten Listen geht kein Ziehen.
- [ ] Jeder Schritt lässt sich direkt rückgängig machen. Unterordnen, Herauslösen und Nach-ganz-oben gehen auch ohne Ziehen über „⋯“.
- [ ] Niemand steht unter sich selbst oder einem seiner Kinder, auch wenn zwei Geräte gleichzeitig ziehen.
- [ ] Baum und Reihenfolge liegen am Rechner, gelten je Projekt auf jedem gekoppelten Handy und überstehen Neustart und Abgleich. Branch, Basis und Datensatz des Pull Requests ändern sich nicht.
- [ ] Zu Beginn stehen alle einzeln da. Wird ein übergeordneter Pull Request gemergt oder geschlossen, rücken seine Kinder eine Ebene nach oben.
- [ ] Die Geste ist dieselbe wie bei den Chats (281) und wird nur einmal gebaut.

### K6 · Aktionen an der Zeile

- [ ] „⋯“ bietet: Chat öffnen oder beginnen · an den Autopiloten geben oder zurücknehmen · nach ganz oben, unterordnen, herauslösen · auf GitHub ansehen. Was gerade nicht geht, fehlt; in „Nach Aufbau“ fehlt alles zum Ordnen.
- [ ] Ein Tipp auf die Zeile öffnet den Pull Request. Mergen steht nicht im Menü.

### K7 · Geöffneter Pull Request

- [ ] Reihenfolge der Übersicht: was den Nutzer braucht mit dem passenden Knopf, Chats, übergeordneter und untergeordnete Pull Requests, Tickets, Beschreibung, Details mit CI und Git-Basis.
- [ ] Der volle Titel ist hier zu lesen, auch wenn ihn die Liste kürzt.
- [ ] Die übrigen Reiter bleiben, wie sie sind.

### K8 · Merge (eigenes, späteres Ticket)

- [ ] Der Knopf steht nur im geöffneten Pull Request und nur bei grüner CI ohne Konflikt.
- [ ] Vor dem Merge steht da, was in welchen Branch geht, deutlich, wenn es nicht main ist. Erst die Bestätigung mergt.
- [ ] Der Rechner prüft Recht, Kopf-Commit, CI und Konflikt unmittelbar vorher noch einmal.
- [ ] Bis es das gibt, führt der Knopf bei „Fertig zum Übernehmen“ zu GitHub.
- Offen: Ein Entwurf lässt sich auf GitHub nicht mergen. Vorschlag: „Bereit zur Prüfung“ führt zuerst zum Aufheben des Entwurfs, nicht direkt zum Merge.

### K9 · Erledigt

- [ ] Der Filter der Stufen hat zusätzlich „Erledigt“: gemergte und geschlossene Pull Requests, die neuesten zuerst, mit eigenem Symbol und ohne Baum und Ziehen.

### K11 · Sprache

- [ ] Die Ansicht heißt „Arbeit“. Am Feature steht „5 in Arbeit“ und „1 braucht dich“, im geöffneten Feature „In Arbeit“.
- [ ] In Beschriftungen, Hinweisen und Texten für Vorleser des Backlogs kommt „PR“ oder „Pull Request“ nicht vor. Titel und Beschreibungen, die jemand geschrieben hat, bleiben unverändert.
- [ ] In Liste, Knöpfen und Sortierung steht: „Fertig zum Übernehmen“ (statt Bereit zum Merge), „Übernehmen“ (Mergen), „Konflikt lösen“ (Konflikt mit der Basis), „Prüfung fehlgeschlagen“ (CI ist rot), „Nach Aufbau“ (Nach Branches), „Übernommen“ (Gemergt).
- [ ] Nummer und genauer Ziel-Branch stehen weiter in den Details und in der Rückfrage vor dem Übernehmen.
- [ ] Die englische Fassung sagt „Work“ und ersetzt dieselben Fachwörter.
- [ ] `GLOSSARY.md` nennt den Begriff und grenzt ihn vom „Arbeitsstand“ einer Session ab; der Eintrag „Backlog (Handyseite)“ passt zum neuen Aufbau.

### K10 · Nach Aufbau

- [ ] Die Auswahl der Sortierung hat als dritten Eintrag „Nach Aufbau“. Dort steht jeder Pull Request unter dem offenen Pull Request, dessen Quell-Branch sein Ziel-Branch ist.
- [ ] Wer in einen Branch ohne offenen Pull Request geht, steht auf der obersten Ebene unter dem Namen dieses Branches, etwa „main“.
- [ ] Statt der letzten Aktivität nennt die zweite Zeile das Ziel: „auf #372“ oder „auf main“. So bleibt die Kette lesbar, auch wo der Einzug nicht weiter wächst (ab der sechsten Ebene).
- [ ] Geschwister stehen nach letzter Aktivität. Auf- und Zuklappen merkt sich diese Ansicht getrennt vom eigenen Baum.
- [ ] Die Ansicht ist nur zum Lesen: Kein Ziehen, kein Unterordnen, und nichts hier ändert Ziel oder Branch. Langes Drücken sagt, warum.
- [ ] Der eigene Baum und die eigene Reihenfolge bleiben unverändert, wenn man hin und her wechselt.
- [ ] Ändert sich das Ziel eines Pull Requests, stimmt der Baum nach dem nächsten Abgleich.
- [ ] Die Angaben kommen aus dem Datensatz (`branch`, `base`) und, wo bekannt, von GitHub; dessen Stand gilt bei Abweichung (Annahme). Befund vom 27.12.2026: 68 von 70 Datensätzen nennen „main“, auf GitHub zielt aber nur einer der 28 offenen Pull Requests auf main.

## Vorschlag für den Schnitt

1. K4 zusammen mit 279 und 280, damit die Zeile nur einmal umgebaut wird
2. K3 mit Schalter
3. K1, K2 und K5; die Geste des Clickdummys hat der Nutzer für gut befunden, sie ist die Vorlage auch für 281
4. K10
5. K6, K7, K9
6. K8 für sich
7. „Features“: P1, P2 und P4, dann P5, zuletzt P3 mit dem Schreiben der Rangfolge

K11 (Sprache) gilt ab dem ersten Schritt, damit keine Beschriftung zweimal geändert wird.

Neue Handypunkte pausieren, bis der Umbau aus #369 auf dem Server ist.

## Für die Projektleitung

- **#387** muss an die zwei Ansichten angepasst werden, oder dort wird eine andere Lösung mit dem Nutzer besprochen.
- **#385** zeigt einen Baum aus Herkunft und Git-Basis. Der eigene Baum (E3) ist davon getrennt und reine Ordnung. „Nach Aufbau“ (E9) entspricht dem Stapel aus #385 und sollte dieselben Daten nutzen.
- **Warum Git nicht die einzige Ordnung ist:** Die 28 offenen Pull Requests hängen alle unter #369, bis zu zehn Ebenen tief. Oben stünde ein einziger Eintrag.
- **Daten:** Konflikte liest `src/main/adapters/github-cli/pr-watch.ts` schon (`mergeable`); in der Zeile fürs Handy (`prGlance`) fehlen sie. Dort fehlt auch, dass eine Session am Pull Request auf den Nutzer wartet.
- **`fastlane`** (Label auf GitHub, heute am Rechner) bleibt unberührt und ist nicht dasselbe wie die eigene Reihenfolge.

## Nicht enthalten

Die Ansicht „Features“ (steht in [features.md](features.md)), Anlegen und Planen von Pull Requests (249, 250, #387), Ansicht am Rechner, Suche.

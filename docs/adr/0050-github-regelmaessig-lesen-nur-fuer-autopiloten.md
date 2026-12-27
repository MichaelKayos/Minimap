# GitHub regelmäßig lesen, nur solange ein Autopilot es braucht

23. Dezember 2026 · Für den Bereich [Workflows](../../.scratch/workflows/spec.md), Plan [Autopiloten](../../.scratch/workflows/specs/autopiloten.md), Ticket [71](../../.scratch/workflows/issues/71-pull-request-ereignisse.md). Neben [ADR 0029](0029-der-autopilot-holt-und-spult-vor.md) (Git holen für den Autopilot) die zweite Ausnahme davon, dass Minimap das Remote des Nutzers nie von selbst liest. Es gilt weiter [ADR 0033](0033-ereignisse-gehoeren-ihrer-erweiterung.md) (Ereignisse gehören ihrer Erweiterung).

**Ausgangslage.** Ein Autopilot soll auf Pull Requests reagieren: ein Label, ein neuer Pull Request, das Ende des Entwurfs, beendete Prüfungen, eine Review, ein Merge. Minimap liest GitHub bisher nur, wenn der Nutzer in der Seite Pull Requests synchronisiert. GitHub meldet Änderungen nur an einen Server, den es erreicht; den hat eine Desktop-App nicht.

**Entscheidung.**

- **Lesen nur bei Bedarf.** Minimap liest die Pull Requests einer offenen Umgebung regelmäßig, solange dort eine Aktivierung mit einem Auslöser `pull-requests.*` aktiv ist oder ein Lauf auf ein solches Ereignis wartet. Ebenso zählt ein Lauf, dessen Schritt auf geprüfte Bedingungen am Pull Request wartet ([73](../../.scratch/workflows/issues/73-abschluss-durch-fakten.md)); nach dem Ende seiner Session und mit seiner Frist liest Minimap je einmal außerhalb des Takts. Endet das letzte davon oder schließt das letzte Fenster der Umgebung, endet der Takt. Sonst fragt Minimap GitHub wie bisher: auf Wunsch und beim Holen des Autopiloten (ADR 0029).
- **Alle 5 Minuten, ein Lesen nach dem anderen.** Nach einem Fehler wächst die Pause bis auf 30 Minuten. „GitHub abgleichen“ wartet nicht auf den Takt. Eine Synchronisierung von Hand löst dasselbe Lesen aus.
- **Ereignisse aus einem Vergleich.** Minimap speichert je Umgebung den letzten Stand (Branch, Ziel, Kopf, Entwurf, Labels und wann sie gesetzt wurden, Prüfungen, Kennungen der Reviews) und meldet, was sich geändert hat. Das erste Lesen meldet nichts. Weil der Stand die App überlebt, kommt auch, was geschah, während sie zu war. Hört nichts mehr zu, geht der Stand: Wer später wieder einschaltet, bekommt nichts Altes.
- **Zuweisungen und eigener Login** ([74](../../.scratch/workflows/issues/74-unbeaufsichtigter-agentenschritt.md)). Dasselbe Lesen fragt ab, wem ein Pull Request zugewiesen ist und wer angemeldet ist, damit kein Autopilot an der Arbeit eines anderen schreibt. Beides bleibt im Arbeitsspeicher und steht in keinem Ereignis. Fehlt eines davon, startet nichts.
- **Zeitpunkt der Labels und wartende Merges** ([77](../../.scratch/workflows/issues/77-drei-vorlagen.md)). Dasselbe Lesen fragt ab, wann die Labels gesetzt wurden, damit ein altes Label nicht als neues Ergebnis zählt. Wartet ein `merged` noch auf seinen Start, liest Minimap diesen Pull Request mit, obwohl er geschlossen ist.
- **Erst speichern, dann melden.** Stürzt die App dazwischen ab, fehlt ein Ereignis; zweimal kommt es nie.
- **Fehler verlieren nichts.** Offline, abgemeldet, Anfragegrenze, kein GitHub-Remote oder nicht erreichbar: Der gespeicherte Stand bleibt, der Grund steht als Wort aus einer geschlossenen Menge bereit, und das nächste gelungene Lesen meldet alles.
- **Forks melden nichts.** Ein Pull Request aus einem anderen Repository, auch einer mit unbekannter Herkunft, kommt weder in den Stand noch in ein Ereignis. Titel, Beschreibung und Kommentare fragt dieses Lesen nicht ab.
- **Nur lesen, mit der Anmeldung von `gh`.** Eine Anfrage an die GraphQL-API je 50 offene Pull Requests, mit Labels, Prüfungen und Reviews und den neu dazugekommenen, die schon wieder geschlossen sind; dazu eine für die, die offen waren und es nicht mehr sind.

**Warum.** Ohne regelmäßiges Lesen startet ein Autopilot erst, wenn jemand die Seite öffnet, und dann braucht man ihn nicht. An den eingeschalteten Autopiloten gebunden, bleibt es eine Folge einer Wahl des Nutzers. Ein Fork ist fremder Inhalt, den jeder anlegen kann; er darf keine Arbeit mit den Rechten des Nutzers anstoßen.

**Verworfen.**

- **Webhooks:** brauchen einen erreichbaren Server oder einen Dienst dazwischen.
- **Immer lesen, sobald ein GitHub-Remote da ist:** Netzverkehr ohne Anlass.
- **Den Ereignisstrom von GitHub lesen:** Er kommt verzögert und nennt beendete Prüfungen nicht; ein Vergleich wäre trotzdem nötig.
- **Je Pull Request eigene Anfragen, wie beim Synchronisieren von Hand:** bei vielen offenen Pull Requests schnell an der Anfragegrenze.

**Folgen.**

- `PRODUCT.md` nennt die Ausnahme.
- Was zwischen zwei Blicken hin und zurück geht (ein Label gesetzt und wieder entfernt), meldet Minimap nicht. Ein Label, das entfernt und neu gesetzt wurde, meldet es einmal: GitHub nennt, wann es zuletzt gesetzt wurde. Fehlt diese Zeit, im Stand oder auf GitHub, bleibt es dabei still. Ein Ereignis kommt bis zu 5 Minuten später.
- Ein Durchgang liest höchstens 1000 offene Pull Requests; darüber gilt er als nicht erreichbar, statt halb zu melden.

**Ergänzt am 24. Dezember 2026:** „Nur lesen“ hat eine Ausnahme: die Markierung des Anspruchs ([ADR 0052](0052-ein-rechner-beansprucht-einen-pull-request.md)). Gelesen wird sie über die REST-API, weil GraphQL sie nicht zeigt.

**Ergänzt am 24. Dezember 2026:** Der Abstand ist einstellbar, 1 bis 60 Minuten, Vorgabe 5 (workflows/86). Die Pause nach Fehlern wächst weiter bis auf 30 Minuten und ist nie kürzer als der Abstand.

# 53: Remote Control liest durch das Tor

**What to build:** Die lesenden Wege der Handyseite (Liste, Session, Beiträge, Ströme, Pull Requests) rufen Operationen des Katalogs als Art `device`; die Adressen der Seite bleiben.

**Type:** task

**Blocked by:** 51, 49, sessions/72, agent-harness/11, 45, git/14, 60

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 11 · Entscheidungen 91, 92, 95, 148, 149, 167, 199, 200, 203, 206, 229, 230, 219, 235

**Anforderungen:** A3, A11

Abbildung der Routen: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 13, Tabelle „Adresse der Handyseite → Kennung“ (Teil 6.2 ist überholt). Lesende Aufrufe stehen in keinem Protokoll; sie setzen nur „zuletzt gesehen“ am Gerät (E203, 62). Zu Kriterium 4: Heute schützt die Ströme, dass der Adapter nur „geändert“ weitergibt (`src/main/adapters/remote-control/stream.ts`); am Tor tragen die Rahmen Daten. Zu Kriterium 6, am Code von heute geprüft: `/pull-sessions/<id>` liest die Arbeitsordner des Projekts (`sessions.folders` in `src/main/remote-control/pull-sessions.ts`) und den Ort des Pull Requests über die Fähigkeit `pull-request-sessions` und gibt nur Kennungen von Sessions, einen Wahrheitswert (`worktree`) und mit `startIn` die Kennung eines Projekts heraus; die Ansicht eines Pull Requests trägt Name und Spalte seiner Tickets (`read` in `src/main/ipc/plugins/pull-requests/view.ts`); das Angebot vor einem Start nennt, ob ein neuer Worktree möglich ist (`src/main/remote-control/starts.ts`). E200 nennt keine der drei; E219 gibt ihnen Kennungen (Kriterium 6; dritte Prüfung, P2-8). Stand je Befund der ersten und der zweiten Prüfung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 18 und 19.

**Baut auf:** Pull Request #358 (Remote Control), seit dem 24. Dezember in `main`

**Zweite Prüfung nicht bestanden (24. Dezember 2026):** Fünf neue Befunde der Stufe P1, und zwei der ersten Prüfung sind nur zum Teil behoben (erster [Bericht](../../architecture/research/einordnung/j-pruefung-http-remote-control.md)). Die zweite Fassung des Entwurfs vom 25. Dezember 2026 (E195 bis E208) hat die dritte Prüfung nicht bestanden ([Bericht](../../architecture/research/einordnung/n-dritte-pruefung-http-remote-control.md)): kein P0; „HTTP auf Loopback“ ist ohne offenen P1, fünf P1 betreffen Geräte am Tor. Gebaut wird erst, wenn der Nutzer das Gate für dieses Ticket freigibt.

**Zweite Fassung (25. Dezember 2026):** Die Kriterien sind nach den Befunden N1 bis N16 der [zweiten Prüfung](../../architecture/research/einordnung/l-zweite-pruefung-http-remote-control.md) und nach E195 bis E208 überarbeitet; welcher Befund wo steht, nennt die Erhebung in Teil 19.

Bildschirm und Änderungen eines Terminals kommen aus `remote.screen` (agenten-zugriff/60, letztes Kriterium); `sessions.timeline` weist Terminals ab.

**Runde 21 (25. Dezember 2026):** Die Entscheidungen E219 bis E224 und E234 bis E236 sind eingearbeitet. Stand je Befund der dritten Prüfung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 19.5. Das Ticket bleibt gesperrt (E229), bis die schmale Nachprüfung gegen B1 bis B5 besteht (E230).

Aus der dritten Prüfung ([Bericht](../../architecture/research/einordnung/n-dritte-pruefung-http-remote-control.md), B2), entschieden mit E235: `/pulls` fasst alle offenen Projekte zusammen und nennt kein Projekt (`src/main/remote-control/pulls.ts`). Die offenen Projekte kommen aus `remote.projects`, das nur die Kopplung verlangt (Kriterium 3); die Operation baut deshalb dieses Ticket, nicht mehr 61, das an diesem hängt.

**Schmale Nachprüfung (25. Dezember 2026):** bestanden, kein P0, kein P1; ihre Hinweise der Stufe P2 stehen in den Kriterien ([Bericht](../../architecture/research/einordnung/q-nachpruefung-http-remote-control.md); Stand je Hinweis: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 19.7).

## Abnahmekriterien

- [ ] Liste, Zustand, Beiträge, frühere Beiträge und die zwei Ströme der Handyseite kommen aus `sessions.list`, `get`, `read`, `watch` und `timeline`; für eine Terminal-Session kommen Bildschirm und Änderungen aus `remote.screen` (60), und `/events/<id>` meldet für ein Terminal ohne verbundenes Fenster Änderungen aus `sessions.watch`, wie heute aus Liste und Übersicht; kein lesender Weg ruft mehr `overview`, `nativeAccess` oder `history()` direkt.
  - Prüfung: standard · Suche im Code; bestehende Tests von Remote Control laufen · manual
- [ ] Adressen und Antworten der Handyseite bleiben, wie #358 sie in `src/shared/remote/` festlegt (E149); die Seite braucht keine Änderung. `/pair`, `/health` und die Seite selbst bleiben vor dem Tor (E206).
  - Prüfung: standard · Bestehende Tests der Seite laufen unverändert · manual
- [ ] Pull Requests liest das Gerät über `pullRequests.list` und `pullRequests.inspect`, mit Namen und Zustand der Checks (E200), und nur für offene Projekte. Die offenen Projekte nennt `remote.projects`: Dieses Ticket baut die Operation, nur für Geräte (60, Kriterium 1). Sie verlangt nur die Kopplung, antwortet ohne Umgebung und nennt je Projekt Kennung und Name, nie einen Pfad (E235). `/pulls` ruft je offenem Projekt `pullRequests.list` mit dieser Kennung und fasst die Antworten zusammen; sichtbar bleibt, was heute sichtbar ist. Kein Weg von Remote Control ruft `pullRequests.workflows`: Läufe und Protokolle der CI erreichen kein Gerät.
  - Prüfung: critical · Test mit einem gekoppelten Gerät ohne weitere Rechte und zwei offenen Projekten: `/pulls` nennt die Pull Requests beider und keinen eines geschlossenen Projekts, und `/projects` nennt je offenem Projekt Kennung und Name, keinen Pfad und keine Angabe zum Starten; Test je Art von Aufrufer: `remote.projects` nimmt das Tor nur von einem Gerät an; Suche im Code nach `pullRequests.workflows` unter `src/main/remote-control/` und im Adapter · manual
- [ ] Was ein Gerät ohne ein Recht nicht sieht, fehlt schon in der Antwort des Tors, nicht erst im Adapter: offene Freigaben ohne „Zusatzrechte“, die Kennung des Laufs ohne eines der zwei Rechte, Angebote zum Starten und Fortsetzen ohne „Sessions starten“. Dasselbe gilt für jeden Rahmen der Ströme `sessions.watch` und `sessions.timeline`, Momentaufnahme wie Änderung: Kein Rahmen für ein Gerät trägt ein Feld, das die Antwort von `sessions.get` oder `sessions.read` demselben Gerät verweigert.
  - Prüfung: critical · Test je Feld und je Recht am Tor, ohne den Adapter, für die Antwort und für die Rahmen beider Ströme; Test: „Zusatzrechte“ bei offenem Strom entziehen, kein späterer Rahmen trägt eine Freigabe · manual
- [ ] Liste und Lesen brauchen kein offenes Fenster; nur der Bildschirm eines Terminals braucht eines (60). Remote Control läuft, solange der Kern lebt und sein Schalter an ist, auch nachdem das letzte Fenster geschlossen ist; das Gerät liest dann nur (E203).
  - Prüfung: standard · Test im Zusammenbau ohne Fenster; Test: letztes Fenster schließen, Lesen geht weiter, ein Auftrag antwortet `no-window` · manual
- [ ] Drei Angaben der heutigen Seite haben seit E219 eine Kennung. Die Sessions eines Pull Requests (`/pull-sessions/<id>`) und Name und Spalte der Tickets in der Ansicht eines Pull Requests sind Felder der Antwort von `pullRequests.inspect`; dieses Ticket ergänzt sie dort, soweit git/14 sie nicht schon trägt. Ob ein Start einen neuen Worktree anlegen kann, ist ein Feld von `remote.projects`, das nur ein Gerät mit „Sessions starten“ sieht (E235); es kommt mit 61. Keine Antwort nennt einem Gerät einen Pfad, und kein Weg liest die drei Angaben am Tor vorbei: `/pull/<id>` und `/pull-sessions/<id>` rufen für ein Gerät weder `native.folders` noch die Fähigkeiten `pull-request-view` und `pull-request-sessions` direkt.
  - Prüfung: critical · Test: `/pull/<id>` und `/pull-sessions/<id>` antworten einem gekoppelten Gerät wie heute, aus der Antwort von `pullRequests.inspect`; Test: Keine der Antworten enthält den Pfad eines Ordners der Testumgebung; Suche im Code, außerhalb des Startwegs (`session-start.ts`, der mit 61 folgt), nach `sessions.folders` und den Fähigkeiten `pull-request-view` und `pull-request-sessions` unter `src/main/remote-control/` · manual

## Comments

- 2026-12-25 (Einordnung von #336): Kein Kriterium geändert. Die Antworten zu Pull Requests tragen ein weiteres, freiwilliges Feld `platform` (`prGlance` in `src/shared/pull-request-view.ts`); die Handyseite schreibt danach `#12` oder `!12`. „Adressen und Antworten bleiben“ meint seit dem Merge diesen Stand. Checks von Azure DevOps kommen über dieselbe Antwort von `pullRequests.inspect`, mit Namen und Zustand (E200). Ein Gerät ruft keine Operation `azure-devops.*`: Die feste Liste nennt keine.

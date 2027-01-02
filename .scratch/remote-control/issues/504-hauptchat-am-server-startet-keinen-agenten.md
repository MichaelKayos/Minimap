---
stage: verify
---

# 504: Eine Nachricht an einen Agenten bleibt am Server ohne Antwort liegen

**What to build:** Schreibt der Nutzer einem Agenten im Hauptchat, beginnt der Agent zu arbeiten, auch wenn am Rechner nur der Server ohne Fenster läuft. Geht das nicht, steht der Grund sofort im Chat.

**Type:** bug

**Status:** ready-for-agent

Meldung: FB-177 · Verwandt: 369 (ein Weg für App und Server), 365 (Wecken am Server), 519 (Hauptchat), 535 (Session an Agenten hängen), workflow-board/77 (E312)

Plan: [Remote Control per CLI](../specs/cli-server.md)

## Was passiert

Der Nutzer am 31.12.2026: „ich habe im mainchat dem solution architect agent die aufgaben der session übergeben wollen, ich habe den prompt abgeschickt, aber nichts ist passiert“

Die Nachricht steht im Chat, der Agent startet nicht, und am Handy weist nichts darauf hin.

## Was passieren sollte

Der Agent beginnt nach dem Absenden, sichtbar im Chat. Kann er nicht beginnen, sagt der Chat warum und was zu tun ist.

## Schritte zum Nachstellen

1. Am Rechner die App beenden und `minimap serve --remote` starten, kein Fenster öffnen.
2. Am Handy den Hauptchat eines Agenten öffnen, dessen Profil im Projekt liegt.
3. Eine Nachricht senden.
4. Sie erscheint im Verlauf. Es kommt weder ein Lauf noch eine Antwort noch ein Hinweis.

## Ursache

**Belegt** (gelesen auf `c192afbe31`, dem Stand des laufenden Servers):

- Die Nachricht ist gespeichert und veröffentlicht, als offen vermerkt und nicht verloren. Vier Minuten später gab es keinen Auftrag im Zustelljournal, auch keinen blockierten, keine Antwort und keine Zeile im Protokoll. Eine Pause ist nicht gespeichert, das Profil des Agenten ist lesbar und auf `addressed` gestellt.
- Die Inbox schaltet ihre Zustellung nur in `windowOpened` ein (`src/main/ipc/plugins/inbox/index.ts`). Das ruft allein `src/main/app/phases/windows.ts` beim Zeigen eines Fensters. Für den Server gibt es `environmentOpened`; die Inbox nutzt es nicht.
- Das ist Absicht: E312 (Nutzer, 26.12.2026) sagt, dass Inbox und Minimap-Agenten ohne Fenster „von selbst kein Modell“ starten. `src/main/ipc/plugins/contributions.ts` nennt die Regel.
- Dagegen steht die spätere Entscheidung des Nutzers vom 29.12.2026 in 369: „was die app kann kann der server“.
- Die Antwort an das Handy (`InboxGlance` in `phone-chats.ts`) kennt „läuft“, aber keinen Zustand für „gespeichert, wird hier nicht zugestellt“.

**Vermutet:** Mitgelieferte Minimap-Agenten ohne Profil im Projekt trifft dasselbe, denn auch ihre Laufzeit hängt an `windowOpened`. Öffnet jemand ein Fenster, wird die liegende Nachricht wahrscheinlich nachgeholt. Beides ist nicht geprobt.

## Entscheidung

Der Nutzer am 31.12.2026 (über die Projektleitung): Am Server starten nur seine eigenen Nachrichten von selbst. Schreibt ein Agent einem anderen, startet dieser erst mit einem Tipp des Nutzers.

## Annahmen

- E312 sollte verhindern, dass ein Server unbemerkt Arbeit beginnt. Eine Nachricht, die der Nutzer selbst schickt, ist ein ausdrücklicher Auftrag und fällt nicht darunter. Der Eintrag E312 braucht diese Präzisierung.

## Abnahmekriterien

- [x] Am Server ohne Fenster startet eine Nachricht des Nutzers im Hauptchat genau einen Lauf des angesprochenen Agenten, mit denselben Rechten, Grenzen und Freigaben wie in der App. Die Antwort erscheint am Handy.
  - Prüfung: critical · Test am Server ohne Fenster vom Senden bis zur Antwort, je einmal mit Profil im Projekt und mit mitgeliefertem Agenten · Nutzer
  - Beleg: test · `tests/unit/main/app/serve-inbox.real-git.test.ts` („antwortet auf eine Nachricht vom Handy mit genau einem Lauf“, Server und App, je Projektprofil und mitgelieferter Agent; nachgebauter Anbieter)
- [x] Schreibt am Server ohne Fenster ein Agent einem anderen, startet nichts von selbst. Der Chat zeigt am Handy, dass die Nachricht auf den Nutzer wartet; ein Tipp startet genau einen Lauf.
  - Prüfung: critical · Test am Server, auch mit Neustart vor dem Tipp und doppeltem Tipp · Nutzer
  - Beleg: test · `tests/unit/main/app/serve-inbox.real-git.test.ts` („ein Agent beauftragt einen anderen“, mit Neustart und zwei gleichzeitigen Tipps), `tests/unit/main/app/delivery-unseen.test.ts`
- [x] Eine Nachricht, die schon liegt, wird nach dem Einspielen höchstens einmal zugestellt, auch nach Neustart und beim Wechsel zwischen App und Server. Was lange lag, startet nicht unbemerkt: Der Chat bietet das Starten an.
  - Prüfung: critical · Test mit liegender Nachricht, Neustart und Wechsel · standard
  - Beleg: test · `tests/unit/main/app/serve-inbox.real-git.test.ts` („Liegendes wartet nach einem Neustart …“, danach App mit Fenster), `tests/unit/main/app/delivery-unseen.test.ts` (Neustart, Wechsel zur App und zurück, Fenster auf und zu)
- [x] Nach dem Absenden zeigt der Chat, wie es steht: wartet, wartet auf Freigabe, arbeitet oder nicht gestartet mit Grund und nächstem Schritt. Stille gibt es in keinem Fall.
  - Prüfung: critical · Komponententest je Zustand, Vertragstest für App und Server · Nutzer
  - Beleg: test · `tests/unit/renderer/src/phone/InboxState.test.ts`, `tests/unit/main/ipc/plugins/inbox/phone-orders.test.ts`, `tests/unit/main/app/serve-inbox.real-git.test.ts`
- [x] Pause, Notstopp und die Grenze für gleichzeitige Läufe gelten am Server wie in der App. Der Notstopp ist vom Handy erreichbar, oder das Ticket nennt den Weg dorthin.
  - Prüfung: critical · Test am Server · standard
  - Beleg: test · `tests/unit/main/app/delivery-unseen.test.ts` (Pause, Grenze, Notstopp), `tests/unit/main/app/serve-inbox.real-git.test.ts` („Der Notstopp vom Handy …“). Weg am Handy: in der Unterhaltung unter **Aufträge** auf **Notstopp**, danach **Fortsetzen** (mit dem Recht für Freigaben, sonst am Rechner)
- [x] Darf der Agent nur lesen, ist das im Hauptchat vor dem Absenden zu sehen, damit niemand ihm Arbeit gibt, die er nicht ausführen kann.
  - Prüfung: standard · Komponententest mit `read-only` · Nutzer
  - Beleg: test · `tests/unit/renderer/src/phone/InboxState.test.ts` („sagt vor dem Senden, dass der Agent nur liest“)
- [x] E312, workflow-board/77 und `cli-server.md` nennen die neue Regel.
  - Prüfung: standard · review
  - Beleg: review · E312 in `zielarchitektur.md`, Kommentar in workflow-board/77, `cli-server.md` Abschnitt zum Leerlauf; dazu `docs/architecture.md` und `docs/remote-control.md`

Nachtrag vom 01.01.2027, gebaut mit 545 und 546:

- [x] In einer Unterhaltung im alten Format 1 beginnt eine gesendete Nachricht genau einmal, auch wenn Git den Ordner beim Einlesen kurz sperrt; ein Branchwechsel danach beginnt sie nicht noch einmal. Das gilt am Handy und im Fenster der App.
  - Prüfung: critical · genau ein Lauf · `read-model-awaited.test.ts`, `serve-inbox-idle.real-git.test.ts`
  - Beleg: critical · „auch wenn Git den Ordner gerade dann kurz sperrt …“ und „auch wenn die Sperre schon kam, bevor jemand die Nachricht meldete …“ in `read-model-awaited.test.ts`, „im alten Format beginnt Gesendetes genau einmal …“ in `serve-inbox-idle.real-git.test.ts`, das Fenster meldet Geschriebenes demselben Leser: „sucht im Format 1 eine Nachricht aus dem Fenster selbst …“ in `tests/unit/main/ipc/routes/inbox.test.ts`

## Comments

- 31.12.2026, Feedback: Das Profil des angesprochenen Agenten ist `read-only`. Auch nach der Behebung könnte er Aufgaben einer Session lesen und planen, aber nicht umsetzen. „Aufgaben der Session übergeben“ berührt 535, das ordnet eine Session aber nur zu.
- 31.12.2026, 15:42 Uhr, Projektleitung: Angenommen, dringend, vor 0.1.0, direkt nach 535 und 538. Eine Nachricht des Nutzers startet am Server wie in der App, das folgt aus 369. Ob Nachrichten von Agenten an Agenten dort ebenfalls von selbst starten, ist beim Nutzer angefragt; bis dahin nein, der Chat bietet das Starten an.
- 31.12.2026, 15:57 Uhr, Nutzer („accepted“): Am Server starten vorerst nur seine eigenen Nachrichten einen Agenten von selbst. Schreibt ein Agent einem anderen, zeigt der Chat das an, und der Nutzer startet ihn mit einem Tipp.
- 31.12.2026, Feedback: Von der Projektleitung angenommen, dringend, vor 0.1.0, direkt nach 535 und 538. Entscheidung des Nutzers zu Nachrichten zwischen Agenten ergänzt.
- 31.12.2026, gebaut, noch nicht committet und ohne CI-Lauf. Inbox und mitgelieferter Agent beginnen jetzt mit dem offenen Ordner statt mit dem Fenster (`environmentOpened`). Ohne Fenster startet nur, was der Nutzer gerade vom Handy schickt oder antippt (`src/main/agent-inbox/delivery-starts.ts`). Belegt ist das durch den Schreibweg, nicht durch den Absender, denn auch Workflows schreiben als `human:owner`.
  - Die Erlaubnis steht nur im Speicher und endet mit dem Ordner. Das Journal bekommt keinen neuen Zustand, ältere Fassungen lesen es weiter.
  - Eine Nachricht an einen Agenten des Projekts beginnt wie in der App erst nach 20 s Ruhe (agent-inbox/55); bis dahin steht **Wartet** da.
  - Ein Lauf, den ein Neustart unterbricht, beginnt nicht erneut. Bei Aufträgen mit gemeinsamem Anspruch nennt das Handy ihn als unklar mit „Neu beauftragen“, wie bisher.
  - Nicht geprobt: ein echtes Handy, der laufende Server und ein echtes Modell. Die Tests bauen nur den Anbieter und das Handy nach.
- 31.12.2026, nach der Gegenlesung behoben:
  - **Starten nur, wo es wirkt:** Ist der Ordner der Nachricht zu, steht „Ordner zu · Unter Projekte öffnen“ da (`window-closed`), sonst „Wartet auf Start“ (`awaiting-start`).
  - **Warteschlange:** Was auf den Nutzer wartet, belegt keinen Platz. Die übrigen Grenzen zählen nur Laufendes und Starts, sie waren nicht betroffen.
  - **Ruhe am Server:** Ohne Fenster sinken die Lesezugriffe je Projekt von etwa 330 auf 8 je Minute. Es bleibt der Blick auf HEAD alle 30 s.
  - **Fortsetzen:** Es verlangt zusätzlich das Recht für Freigaben, denn es löst, was der Nutzer am Rechner anhielt. Der Notstopp braucht nur „Sessions starten“, weil er nichts beginnt.
  - **Rat:** „Neu senden“ steht nur da, wenn sicher nichts mehr folgt, sonst „Noch nicht begonnen“.
  - **Beim Öffnen gesendet:** Die Erlaubnis bleibt für genau diese Nachricht gemerkt, bis die Zustellung des Ordners beginnt. Schließt er vorher oder kommt ein Notstopp, verfällt sie.
- 31.12.2026, aus der Gegenlesung offen, nicht gebaut:
  - Ein alter wartender Gedanke des mitgelieferten Agenten hält neue Nachrichten seines Chats auf, bis der Nutzer ihn startet oder verwirft.
  - Der echte Grund, etwa ein Konto, erscheint erst nach dem Tipp.
  - `sent`, `begun` und `attempts` in `delivery-starts.ts` wachsen, bis der Ordner schließt.
- 31.12.2026, nach der zweiten Gegenlesung behoben:
  - **Vom Wächter verpasst:** Gesendetes blieb in Ruhe liegen, wenn der Wächter sein Ereignis verpasste. Jetzt stößt das Senden selbst ein vollständiges Lesen an. Scheitert es, sucht der Leser höchstens zehnmal weiter, gut drei Minuten lang; danach ruht der Ordner wieder.
  - **Aufgehaltener Auftrag:** Darf ein eigener Auftrag nicht beginnen, etwa ohne Freigabe, läuft nur noch der Takt der Zustellung alle 30 s. Die Zugriffe sinken von 304 auf 182 je Minute, und eine spätere Freigabe wirkt weiter von selbst. Die 182 sind der Takt und der Blick auf HEAD, beide alle 30 s.
  - **Verwerfen:** Bei „Ordner zu“ bietet das Handy jetzt „Verwerfen“ an, sobald ein Gedanke wartet. Danach beginnt die nächste Nachricht des Chats.
- 31.12.2026, offen, nicht gebaut: `src/main/device-sessions/ways.ts` verlangt für `inbox.act` nur das Recht `start`, auch beim Fortsetzen. Dass Fortsetzen zusätzlich das Recht für Freigaben braucht, prüft allein `mayLift` in `src/main/adapters/remote-control/orders.ts`.
- 31.12.2026, 18:53 Uhr, Nutzer („accepted“): Die Probe mit echtem Modell ist seine eigene erste Nachricht nach Merge und Server-Update. Kein eigener Lauf vorher. Den Merge entscheidet er gesondert, mit Bildern.
- 01.01.2027, Nachtrag: Sperrte Git den Ordner genau beim Einlesen, setzte das Lesemodell seinen Anfangsstand neu, und eine eben gesendete Nachricht galt als alter Bestand. Der Agent begann dann nie. Betroffen war nur das alte Format 1; im Format 2 verzögert eine Sperre den Start nur. Behoben in `src/main/agent-inbox/index.ts`.
  - Aus der Gegenlesung, schon vorher so und nicht geändert, alles nur im alten Format 1:
    - Wechselt der Branch, während der Auftrag noch wartet, wird er storniert. Das ist eine bewusste Regel (`delivery.test.ts`); das Handy rät dann „Neu senden“.
    - Sperrt Git den Ordner genau zwischen Reservierung und Start, steht der Auftrag als unklar da und lässt sich wiederholen.
    - Wird eine Nachricht nach einem Neustart des Servers noch einmal übertragen, entsteht sie ein zweites Mal, denn Format 1 merkt sich den Schlüssel nicht.
    - Die Antwort auf eine Frage von vor einem Branchwechsel nennt „Nicht erlaubt“ statt des wahren Grundes.
    - Endet der Leser am Server, bevor ein Auftrag im Journal steht, etwa bei einem Absturz oder wenn das Journal gerade belegt ist, zählt die Nachricht als Bestand. Dafür kommt „Starten“.
  - Was schon liegt, beginnt weiter nicht von selbst. „Starten“ dafür am Handy und am Rechner kommt als eigener PR (Projektleitung, 23:30 Uhr).
  - Der Ausfall von `serve-inbox-idle.real-git.test.ts` in der CI betraf Format 2, also nicht diesen Fehler. Der Test zählte zu früh und wartet jetzt auf den Start.
- 02.01.2027, Umsetzung: „Starten“ für liegen gebliebene Nachrichten im alten Format gebaut, am Rechner und am Handy derselbe Weg. Der Knopf steht nur, wo wirklich etwas beginnen kann, und zwei Tipps starten genau einmal. Offen:
  - Geht das Journal der Zustellung verloren, weiß Minimap nicht mehr, was verworfen war; „Starten“ stünde dort wieder.
  - Ein Agent, der nur von Hand startet, braucht danach noch die gewohnte Freigabe, also einen zweiten Tipp.
  - Ändert sich eine Datei, während die Inbox sie liest, erscheint „Starten“ erst beim nächsten Lesen.

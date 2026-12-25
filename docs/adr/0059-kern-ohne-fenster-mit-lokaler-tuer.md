# Kern ohne Fenster mit lokaler Tür

25. Dezember 2026 · Angenommen. Der Abschnitt „Entscheidung“ gibt Entscheidungen des Nutzers vom 24. und 25. Dezember 2026 wieder: E13, E14, E17, E18, E19 und E22 bis E24 im Plan [Zielarchitektur](../../.scratch/architecture/specs/zielarchitektur.md), in der Fassung nach E70, E84, E85, E98, E185, E256 und E260 bis E262, dazu die Anforderungen A3, A24 und A25. Neu festgelegt ist dort nur der Name eines Befehls, `minimap token grant`. Ergänzt `0030-minimap-ohne-fenster`, `0034-agenten-api-nach-anwendungsfaellen` und den Nachtrag zur lokalen Tür in `0024-ein-vertrag-ueber-jede-verbindung-kein-daemon`. Tickets: agenten-zugriff/31 bis 37, die Rückfrage im Terminal in agenten-zugriff/46.

**Ausgangslage.** Minimap soll ohne Fenster laufen und sich dabei über seine API bedienen lassen (A1, A4 im Plan). Heute geht das nicht:

- Ohne Fenster läuft nur `minimap autopilot`, ohne lokale Tür. Er teilt das Profil mit der App und überschriebe sonst die Datei, in der die Adresse der Tür steht.
- Die CLI erreicht nur eine App, die schon läuft; sonst antwortet sie `app-not-running`.
- Ein fremder Aufrufer braucht ein Client-Token und eine Erteilung. Beides gibt es nur im Fenster. Ein Kern ohne Fenster könnte ihm darum nie mit `ok: true` antworten.

**Entscheidung.**

- **Start nur auf ausdrücklichen Befehl (E17).** `minimap serve` startet das Programm der App ohne Fenster, im Vordergrund, bis `minimap stop`, Strg+C oder das Schließen des Terminals ihn beendet (E23, A25, E256). Ist der Server `minimap` in den Einstellungen aus (`mcpServerMinimap`), startet der Kern trotzdem, meldet sich bereit und sagt deutlich, dass der Zugang aus ist; die Einstellung bleibt unberührt (E260). Die übrigen Befehle starten keinen solchen Kern und antworten ohne laufenden Kern `app-not-running`, mit dem Hinweis auf `minimap serve`. Der zweite ausdrückliche Startbefehl ist `minimap autopilot <Ordner>` (E98); im ersten Inkrement bleibt er, wie er ist.
- **Ein Kern je Profil (E14).** Die Einzelinstanz-Sperre der App gilt auch für `minimap serve`. Läuft die App, verbindet sich die CLI mit ihr. Läuft der Kern ohne Fenster und der Nutzer startet die App, öffnet derselbe Prozess das Fenster. `minimap autopilot` ist im ersten Inkrement die Ausnahme: eigener Prozess, Sperre je Ordner, keine Tür.
- **Fenster kommen und gehen (E18).** Ein mit `minimap serve` gestarteter Kern läuft weiter, wenn ein Fenster geöffnet und wieder geschlossen wird. Eine normal gestartete App verhält sich wie bisher.
- **`minimap stop` beendet nichts, was arbeitet (E23).** Läuft eine Session oder ist ein Fenster offen, läuft der Kern weiter, und der Befehl nennt den Grund. Ein Fenster, das nur noch im Tray liegt ([`0025-schliessen-legt-das-fenster-in-den-tray`](0025-schliessen-legt-das-fenster-in-den-tray.md)), zählt nicht als offen (E261). Auch `minimap stop` verlangt ein interaktives Terminal.
- **Strg+C und das Terminal (A25, E256).** Strg+C im Terminal von `minimap serve` wirkt wie `minimap stop`; erst ein zweites Mal binnen fünf Sekunden beendet den Kern in jedem Fall. Geht das Terminal zu, endet der Kern. Wer ihn dauerhaft will, startet ihn über das System.
- **Eine erste Operation, die ohne Fenster antwortet (E19, E185).** `core.status` nennt Version, API-Version, ob ein Fenster offen ist, und die Stufe des Aufrufers; sie verlangt `see`. `view.show` und `view.capture` antworten ohne Fenster mit dem Grund `no-window`, `view.windows` mit einer leeren Liste. Wer die Stufe nicht hat, bekommt wie bisher den Grund des Registers, ohne Token `no-caller`; er erfährt so nicht, ob ein Fenster offen ist.
- **Client-Tokens an der CLI (E13).** `minimap token create --folder <Ordner> --name <Name>`, `minimap token list` und `minimap token revoke` arbeiten auf demselben Bestand wie das Fenster. Gespeichert wird nur der Hash; das Token selbst erscheint einmal, bei `create`.
- **Nur am Terminal (E13, E24).** Die Befehle unter `minimap token` verlangen ein interaktives Terminal an der Eingabe (stdin) und verweigern, wenn in der Umgebung ein Token je Session liegt (`MINIMAP_AGENT_TOKEN`). Die Ausgabe darf umgeleitet sein: `$(minimap token create …)` geht.
- **Das Token bleibt, die Erteilung endet mit dem Kern (E22, E70).** `minimap token create` legt neben dem Token eine Erteilung im Register des Zugriffs an, die bis zum Ende des Kerns gilt. Die Vorgabe für `--level` ist `see`. Nach einem Neustart gilt das Token weiter, die Erteilung nicht. Die CLI schreibt nie `agentApiAccess`, die Erteilungen ohne Frist aus den Einstellungen.
- **`minimap token grant` erteilt die Stufe neu.** Der Befehl legt für ein bestehendes Token dieselbe Erteilung an wie `create`: für den Ordner des Tokens, bis zum Ende des Kerns, mit derselben Vorgabe, derselben Grenze und denselben Verweigerungen. Ein neues Token entsteht nicht, und das alte gibt er nicht aus. Welches Token gemeint ist, sagt der Nutzer wie bei `minimap token revoke`; die Form legt agenten-zugriff/35 fest. Eine offene Anfrage, die nicht mehr verlangt als `see`, erfüllt er (E270). Verlangt sie `control`, läuft für den Aufrufer schon eine höhere Stufe oder steht der Zugriff auf „Aus“, ändert der Befehl nichts und nennt den Grund (E262, E270).
- **Die CLI erteilt höchstens `see` (E85).** `--level control` weisen CLI und Kern ab. `control` erteilt das Fenster oder, ohne Fenster, eine Rückfrage im Terminal, in dem `minimap serve` läuft. Dieselbe Rückfrage beantwortet ohne Fenster auch offene Anfragen (`access-pending`). Sie gehört zum ersten Inkrement (E97, agenten-zugriff/46).
- **Jede Erteilung steht in einem Journal (E84).** Der Kern trägt jede Erteilung einer Stufe ein, gleich auf welchem Weg, also auch die aus `minimap token create` und `minimap token grant` (agenten-zugriff/45). Das macht eine erschlichene Stufe sichtbar, es verhindert sie nicht.
- **Eigene Rahmen der Tür, keine Operationen (A3).** Neben Aufruf und `list` hat die Tür eigene Rahmen für `minimap stop`, für die Befehle unter `minimap token` und für die Rückfrage zur Stufe im Terminal von `minimap serve` (agenten-zugriff/46). Diese Rahmen gehen nicht durch das Tor. Sie stehen nicht im Operationskatalog, und der Kern nimmt sie nur an der lokalen Tür an, nie über MCP oder HTTP.

**Was bleibt, was sich ändert.**

| Bisher | Jetzt |
| --- | --- |
| [`0030-minimap-ohne-fenster`](0030-minimap-ohne-fenster.md): „Keine Verbindung von außen in v1“ | Gilt nur noch für `minimap autopilot`. Der Kern aus `minimap serve` öffnet die lokale Tür. Dieselbe App, Vordergrund und „kein Dienst“ bleiben. |
| [`0034-agenten-api-nach-anwendungsfaellen`](0034-agenten-api-nach-anwendungsfaellen.md) mit dem Nachtrag vom 20. Dezember in `0024`: Die CLI startet die App nie | Gilt für jeden Befehl außer `minimap serve` (und `minimap autopilot`, wie bisher). |
| Spec [agenten-zugriff](../../.scratch/agenten-zugriff/spec.md), Q3: Der Befehl für Client-Tokens heißt `minimap auth` | Er heißt `minimap token`. |
| [agenten-zugriff/15](../../.scratch/agenten-zugriff/issues/15-aufrufer-und-token-je-session.md), Kriterium 4: ein Client-Token „nie still aus der CLI“ | Die CLI darf es anlegen, aber nur am interaktiven Terminal und nicht mit einem Token je Session. |
| [`0024-ein-vertrag-ueber-jede-verbindung-kein-daemon`](0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md): Kern im Hauptprozess, kein Daemon | Gilt weiter. Der Kern läuft im Programm der App, im Vordergrund und sichtbar in einem Terminal. |

Die Gründe unter „Warum“ und „Verworfen“ sind aus dem Plan und dem Code abgeleitet, im Grilling sind sie nicht festgehalten.

**Warum.**

- Ein Kern je Profil führt ein Register für alle, die über ihn schreiben, und nur einer schreibt die Datei der Tür. Die Regel „nie zwei Schreiber in einer Session“ folgt daraus nicht von selbst: `minimap autopilot` ist im ersten Inkrement ein zweiter Prozess, und nach einem Absturz können abgelöste Läufe weiterschreiben. Die Regel hält das Register mit höchstens einer Schreibreservierung je Session, über alle Prozesse hinweg, und nach einem Absturz gibt es keine neue, bis der alte Lauf abgeglichen ist (A24, E105).
- Ein Start auf Befehl ist sichtbar und hat ein klares Ende. Niemand muss einen Prozess suchen, den ein Skript nebenbei gestartet hat.
- `minimap serve` gehört dem Terminal, in dem es läuft, nicht dem Fenster, das zwischendurch offen war. Darum beendet das Schließen des Fensters nichts.
- Verwaltet die CLI denselben Bestand wie das Fenster, bleibt es bei einem Rechtemodell: ein Token je Client, eine Stufe je Erteilung, jederzeit widerrufbar.
- Eine Erteilung, die mit dem Kern endet, lässt das Rechtemodell, wie es ist: eine Stufe ist eine Erteilung mit Frist (E22). Die Frist ist hier das Ende des Kerns. Läuft `minimap serve` wochenlang, gilt die Stufe ebenso lange, wenn der Nutzer sie nicht vorher widerruft. Der Client behält trotzdem sein Token und braucht nach einem Neustart keine neue Einrichtung.
- `grant` ist im Code schon das Wort für das Erteilen (`src/main/agent-api/access-register.ts`) und steht neben `create`, `list` und `revoke` ohne Verwechslung.

**Verworfen.**

- **Selbststart beim ersten Aufruf, mit Ende im Leerlauf:** Ein Lesebefehl startete nebenbei einen Hintergrundprozess. Das wäre ein Daemon unter anderem Namen, gegen `0024`.
- **Der Besitzer ohne Token:** Der Kern kann den Aufruf des Menschen nicht von dem eines Agenten im selben Konto unterscheiden. Ohne Token hätte jeder Prozess an der Tür die Rechte des Besitzers, auch einer, der sich nur irrt.
- **Tokens nur über Fenster oder Handy:** Auf einem Rechner ohne Fenster käme kein fremder Aufrufer je zu einer Antwort mit `ok: true`.
- **Eine dauerhaft am Token gespeicherte Stufe:** Sie überlebte jeden Neustart, ohne dass der Nutzer sie noch einmal erteilt. Eine Kopie des Tokens hätte sie damit auf Dauer; so hat sie höchstens, was im laufenden Kern gerade erteilt ist. Erteilungen ohne Frist gibt es weiter nur in `agentApiAccess`, gesetzt im Fenster (E70).

**Folgen.**

- **Grenze.** Die Prüfung auf ein interaktives Terminal und auf ein Token je Session läuft im Programm der CLI; gegen einen Prozess im selben Benutzerkonto schützt sie nicht. Der Kern kann sie nicht nachprüfen. Ein solcher Prozess erreicht die Tür auch ohne die CLI, kann `settings.json` und damit `agentApiAccess` ändern und die Dateien im Profil lesen. Dazu gehört die Datei je Session aus `claude --bg` in den App-Daten, mit Token und Tür als Klartext (`src/main/agent-api/session-server-files.ts`). Die Stufen sind darum ein Gurt gegen irrende Agenten, keine Sicherheitsgrenze (E84).
- Ein Aufrufer ohne interaktives Terminal (Container, CI) kommt im ersten Inkrement nicht selbst zu einem Token. Der Weg dafür ist offen. Auch `minimap stop` geht dort nicht.
- Nach jedem Neustart des Kerns erteilt der Nutzer die Stufe neu, mit `minimap token grant` oder im Fenster. Bis dahin antwortet das Register mit seinem Grund.
- Ob der Kern unter Linux ganz ohne Anzeige läuft, belegt erst agenten-zugriff/36.
- HTTP auf Loopback ist nicht Teil dieses ADR; das regelt [`0054-http-auf-loopback-als-gesicht-des-katalogs`](0054-http-auf-loopback-als-gesicht-des-katalogs.md).

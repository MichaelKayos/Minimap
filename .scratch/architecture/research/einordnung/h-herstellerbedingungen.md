# H – Herstellerbedingungen: Darf eine lokale Open-Source-App Claude Code und Codex als Unterprozess steuern?

Stand: 24.12.2026 (Abrufdatum aller Quellen, sofern kein eigenes Datum genannt ist). Keine Rechtsberatung, siehe Abschnitt 7.

**Gegenstand:** Eine quelloffene Desktop-App (MIT, lokal, kein eigener Server, kein Weiterverkauf von Modellzugang) startet die vom Nutzer selbst installierten und angemeldeten Werkzeuge als Unterprozess: (a) Claude Code nicht-interaktiv (`claude -p`, JSON-Strom), (b) Codex über `codex app-server` (JSON-RPC). Die App hält keine Schlüssel oder Tokens und liest keine Anmeldedaten aus.

**Zur Methode:** Die Seiten wurden über ein Abrufwerkzeug gelesen, das den Seitentext in Markdown umwandelt und meist zusammengefasst zurückgibt. Drei Anthropic-Seiten kamen im Volltext an (Rechtsseite von Claude Code, Seite zum nicht-interaktiven Modus, Übersicht des Agent SDK); alle übrigen Aussagen beruhen auf Zusammenfassungen des Werkzeugs und sollten vor einer verbindlichen Entscheidung am Original gegengelesen werden. Primärquelle heißt hier: eine Seite des Herstellers, die ich geöffnet habe. Was nur Dritte berichten oder was ich nur aus Suchtreffern kenne, ist so gekennzeichnet. Insgesamt steht in diesem Dokument genau ein wörtliches Zitat (Abschnitt 2.1).

---

## Kurzfassung

| | Anthropic (Claude Code) | OpenAI (Codex) |
| --- | --- | --- |
| Lizenz des Werkzeugs | proprietär, alle Rechte vorbehalten, Nutzung nach den Commercial Terms | Apache 2.0, quelloffen |
| Offizieller Weg für Drittprodukte | unveränderte Binärdatei ausführen, Nutzer meldet sich selbst an, an Auflagen gebunden (darunter Zustimmung zu den Commercial Terms); für eigene Agenten Agent SDK mit API-Schlüssel | `codex app-server` für tiefe Integration, Codex SDK für Automatisierung; für die Abo-Nutzung in Drittprodukten Sign in with ChatGPT |
| Abo des Nutzers im Drittprodukt | Anmelden an der unveränderten Binärdatei bleibt dem Endnutzer erlaubt; eigenes Anbieten der Claude-Anmeldung oder der Abo-Limits durch Drittentwickler ist ohne Freigabe untersagt | Anmeldung über den App-Server für lokale oder quelloffene Anwendungen geduldet (Wortlaut: bereits gebaute), für kommerzielle oder gehostete Dienste nie erlaubt; empfohlen wird der Umstieg auf Sign in with ChatGPT |
| API-Schlüssel des Nutzers | der klar vorgesehene Weg für Entwickler und für skriptgesteuerte Läufe | der empfohlene Standard für Automatisierung |
| Größte Unklarheit | ob ein lokaler Wrapper um `claude -p` unter die Ausnahme für die unveränderte Binärdatei fällt oder unter das Verbot, Abo-Limits für ein Drittprodukt anzubieten | ob die Duldung auch für neue lokale Open-Source-Apps gilt und für Apps, die nur die vorhandene CLI-Anmeldung mitbenutzen |

Beide Hersteller verbieten übereinstimmend: Zugang weiterverkaufen oder vermitteln, Anmeldedaten oder Tokens einsammeln, den eigenen Produktnamen mit ihren Marken bilden, den Eindruck einer Partnerschaft erwecken. Das Vorhaben tut nichts davon. Offen ist bei beiden vor allem die Abo-Nutzung über die fremde Oberfläche, und dort unterscheiden sich die Antworten. Bei Anthropic bleiben zwei Punkte auch mit API-Schlüssel offen: wer für ein MIT-Projekt den Commercial Terms zustimmt, und ob die Oberfläche als konkurrierendes Produkt gelten kann (1.3).

---

## 1 Anthropic (Claude Code)

### 1.1 Was gilt

**a) Welche Bedingungen gelten für wen.** Die Rechtsseite von Claude Code ordnet zu: Commercial Terms für Team, Enterprise und API-Nutzer, Consumer Terms für Free, Pro, Max und Ultra. Die Lizenzdatei im Repository von Claude Code ist eine einzige Zeile: alle Rechte vorbehalten, Nutzung nach den Commercial Terms. Claude Code ist also nicht quelloffen.
Quellen: <https://code.claude.com/docs/en/legal-and-compliance> (undatiert, Abruf 24.12.2026); <https://github.com/anthropics/claude-code/blob/main/LICENSE.md> (Abruf 24.12.2026).

**b) Claude Code in fremden Produkten.** Dieselbe Seite hat einen eigenen Abschnitt dazu, ob Kunden Claude Code in ihren Produkten anbieten dürfen. Wer Claude Code in seinen Produkten oder Diensten vorinstalliert oder ausführt (Beispiele dort: gehostete Sandboxes, Agenten-Infrastruktur), muss, sofern nichts anderes vereinbart ist, den Commercial Terms zustimmen und diese Auflagen einhalten:

- Die Binärdatei wird unverändert installiert und ausgeführt, so wie Anthropic sie veröffentlicht. Keine eingebaute Anmeldeart darf entfernt, abgeschaltet oder eingeschränkt werden, ausdrücklich weder die Anmeldung mit Claude-Konto noch die mit eigenem API-Schlüssel.
- Der Anbieter darf die Nutzung nicht für seine Endnutzer bezahlen, weiterverkaufen oder vermitteln. Jeder Endnutzer meldet sich mit eigenem API-Schlüssel, eigenem Abo oder eigenem Cloud-Zugang an und wird direkt vom Hersteller (oder Cloud-Anbieter) abgerechnet.
- Name und Logo: siehe 1.1 g.

**c) Anmeldung und Zugangsdaten.** Der Abschnitt zur Authentifizierung auf derselben Seite sagt sinngemäß:

- Die OAuth-Anmeldung ist ausschließlich für Käufer der Abos gedacht und soll die gewöhnliche Nutzung von Claude Code und anderen hauseigenen Anwendungen tragen.
- Entwickler, die Produkte oder Dienste bauen, auch mit dem Agent SDK, sollen die Anmeldung per API-Schlüssel (Claude Console oder unterstützter Cloud-Anbieter) verwenden. Drittentwickler dürfen die Claude.ai-Anmeldung nicht in eigenen Anwendungen anbieten und keine Anfragen im Namen ihrer Nutzer über Zugangsdaten von Free, Pro, Max oder Ultra leiten. Sie dürfen Claude.ai-Zugangsdaten oder Sitzungstokens weder einsammeln noch speichern noch vermitteln; die Anmeldung muss über den Ablauf von Anthropic selbst laufen.
- Ausnahme im selben Abschnitt: Das hindert einen Endnutzer nicht daran, sich an der unveränderten Binärdatei mit seinem eigenen Abo anzumelden, auch dort, wo eine Plattform Claude Code wie unter b) beschrieben bereitstellt.
- Anthropic behält sich vor, diese Beschränkungen ohne Vorankündigung durchzusetzen. Für Fragen zum eigenen Anwendungsfall verweist die Seite an den Vertrieb (Kontaktformular).

**d) Agent SDK und nicht-interaktiver Modus.** Die Übersicht des Agent SDK enthält einen Hinweis: Ohne vorherige Freigabe erlaubt Anthropic Drittentwicklern nicht, die claude.ai-Anmeldung oder deren Limits für ihre Produkte anzubieten, auch nicht für Agenten auf Basis des Agent SDK; stattdessen API-Schlüssel. Dieselbe Seite nennt als Weg für andere Sprachen als Python und TypeScript ausdrücklich, die CLI mit `-p` als Unterprozess zu starten. Die Seite zum nicht-interaktiven Modus beschreibt `claude -p` als das Agent SDK über die CLI. Die Nutzung des Agent SDK unterliegt laut Übersicht den Commercial Terms, auch wenn man damit Produkte für eigene Kunden betreibt.
Quellen: <https://code.claude.com/docs/en/agent-sdk/overview>; <https://code.claude.com/docs/en/headless> (beide undatiert, Abruf 24.12.2026).

**e) Abrechnung programmatischer Nutzung mit Abo.** Ein Hilfeartikel (datiert 30.10.2026) hält fest: Wer mit seinem Claude-Abo angemeldet ist, verbraucht mit Agent SDK und `claude -p` weiterhin die Abo-Limits. Eine Aktualisierung vom 15.06.2026 sagt, die zuvor angekündigten Änderungen an der Agent-SDK-Nutzung seien pausiert, und nennt neben Agent SDK und `claude -p` auch die Nutzung über Apps Dritter als weiterhin aus den Abo-Limits gedeckt. Eine Aktualisierung vom 07.10.2026 ergänzt monatliche API-Guthaben für Max, Ultra und Team, die für API, Managed Agents, Agent SDK und `claude -p` gelten, wenn diese mit einem API-Schlüssel aus einer verknüpften Console-Organisation laufen. Der Artikel beschreibt die Abrechnung, er spricht keine Erlaubnis aus.
Quelle: <https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan> (30.10.2026).

**f) Allgemeine Bedingungen.**

- Consumer Terms (gültig ab 08.10.2025, für Free, Pro, Max, Ultra): Zugriff über Bots, Skripte oder andere automatisierte Mittel ist untersagt, außer über einen API-Schlüssel oder wo Anthropic es ausdrücklich erlaubt. Kontozugang darf nicht geteilt werden. Verboten sind außerdem Weiterverkauf, Reverse Engineering und das Entwickeln konkurrierender Produkte oder Dienste.
  Quelle: <https://www.anthropic.com/legal/consumer-terms>.
- Commercial Terms (gültig ab 17.06.2025, für Team, Enterprise, API): Kunden dürfen die Dienste nutzen, auch um Produkte und Dienste für eigene Kunden und Endnutzer zu betreiben. Untersagt: Zugriff, um ein konkurrierendes Produkt zu bauen, Reverse Engineering, Weiterverkauf ohne Freigabe, und die Unterstützung Dritter dabei. Keine Markenlizenz.
  Quelle: <https://www.anthropic.com/legal/commercial-terms>.
- Usage Policy (gültig ab 08.12.2026): Agentische Nutzung muss die Richtlinie einhalten; wer Agenten betreibt, verantwortet deren Handlungen. Schutzmechanismen dürfen nicht umgangen werden; mehrere Konten zum Umgehen von Schutzmaßnahmen und das Umgehen von Zahlungen sind untersagt. Eine Offenlegungspflicht (Nutzer spricht mit einer KI) gilt für verbrauchernahe Chatbots und Agenten. Meine Lesart, nicht Aussage der Richtlinie: Für ein Entwicklerwerkzeug, dessen Nutzer das Werkzeug selbst startet, ergibt sich daraus keine zusätzliche Kennzeichnung.
  Quelle: <https://www.anthropic.com/legal/aup>.
- Die Rechtsseite ergänzt: Die beworbenen Limits von Pro, Max und Ultra setzen gewöhnliche, individuelle Nutzung von Claude Code und Agent SDK voraus.

**g) Marken und Benennung.** Zwei Stellen, die nebeneinander stehen:

- Rechtsseite: In Klartext darf man zutreffend sagen, dass das eigene Produkt Claude Code vorinstalliert hat oder Claude Code ausführt. Nicht erlaubt sind die Namen oder Logos von Claude Code oder Anthropic als Teil des eigenen Produkt-, Funktions- oder Firmennamens, im eigenen Logo oder so, dass Bau, Billigung oder Partnerschaft durch Anthropic nahegelegt wird. Jede andere Nutzung braucht schriftliche Erlaubnis nach den Trademark Guidelines.
- Agent-SDK-Übersicht (Abschnitt für Partner, die das SDK einbinden): erlaubt sind Bezeichnungen mit dem Namen Claude, etwa als Agent in einer Auswahlliste oder als Zusatz zum eigenen Agentennamen; nicht erlaubt ist die Bezeichnung Claude Code für das eigene Produkt und Darstellungen, die Claude Code nachahmen. Das Produkt soll sein eigenes Erscheinungsbild behalten und nicht wie ein Anthropic-Produkt wirken.
- Trademark Guidelines (gültig ab 01.08.2024): Marken nur wie ausdrücklich gestattet; keine Andeutung von Sponsoring oder Billigung.
  Quelle: <https://www.anthropic.com/legal/trademark-guidelines>.

**h) Einordnung für das Vorhaben (meine Lesart, keine Aussage des Herstellers).** Das Vorhaben erfüllt die Auflagen aus b) dem Wortlaut nach: unveränderte Binärdatei, vom Nutzer installiert; die App sperrt keine Anmeldeart; sie bezahlt, verkauft und vermittelt nichts; der Nutzer meldet sich über den Ablauf von Anthropic an; die App fasst keine Tokens an. Die Ausnahme in c) passt dem Wortlaut nach auf dieses Muster; offen bleibt die Zustimmung zu den Commercial Terms als Auflage aus b). Dagegen stehen drei Stellen, die sich nicht wegdeuten lassen:

1. Der Hinweis in d), dass Drittentwickler die Abo-Limits nicht für ihre Produkte anbieten dürfen, und die Einordnung von `claude -p` als Agent SDK über die CLI. Ob eine Oberfläche, die nur die Binärdatei des Nutzers startet, damit Abo-Limits für ein Drittprodukt anbietet, sagt keine Seite.
2. Die Auflage in b), den Commercial Terms zuzustimmen. Wer das für ein MIT-Projekt ohne Vertragsbeziehung zu Anthropic tut und wie, ist nicht beschrieben.
3. Die Klausel zum automatisierten Zugriff in den Consumer Terms. Dass `claude -p` mit Abo-Anmeldung dokumentiert ist und im Hilfeartikel als abgerechnet beschrieben wird, spricht dafür, dass es als ausdrücklich erlaubt gilt; dass die Limits individuelle, gewöhnliche Nutzung voraussetzen, begrenzt das für unbeaufsichtigte, parallele Läufe.

### 1.2 Abo gegenüber API-Schlüssel

Abo ist hier nicht ein Fall, sondern drei:

| Fall | Bedingungen | Was die Quellen sagen |
| --- | --- | --- |
| Pro, Max, Ultra (auch Free) | Consumer Terms | Anmeldung an der unveränderten Binärdatei ist dem Endnutzer erlaubt. `claude -p` und Agent SDK verbrauchen die Abo-Limits. Das Verbot, Anfragen über Abo-Zugangsdaten zu leiten, nennt genau diese Pläne. Limits setzen gewöhnliche, individuelle Nutzung voraus. |
| Team, Enterprise | Commercial Terms | OAuth ist auch für diese Pläne vorgesehen. Der Verbotssatz zum Leiten über Abo-Zugangsdaten nennt Team und Enterprise nicht; der Hinweis in der Agent-SDK-Übersicht (keine claude.ai-Anmeldung oder Limits für Drittprodukte ohne Freigabe) unterscheidet nicht nach Plan. |
| API-Schlüssel (Console, Bedrock, Google Cloud, Foundry) | Commercial Terms bzw. Vertrag mit dem Cloud-Anbieter | Der für Entwickler und Produkte vorgesehene Weg. Abrechnung beim Inhaber des Schlüssels. Ist `ANTHROPIC_API_KEY` gesetzt, nimmt Claude Code laut Hilfeartikel den Schlüssel statt des Abos. |

Zwei Punkte aus der Seite zum nicht-interaktiven Modus gehören dazu:

- `--bare` nutzt die Abo-Anmeldung nicht (weder claude.ai-Anmeldung noch Langzeit-Token), sondern verlangt einen API-Schlüssel oder Cloud-Zugang. Die Seite nennt `--bare` als empfohlenen Modus für Skript- und SDK-Aufrufe und kündigt an, dass es in einer künftigen Version Vorgabe für `-p` wird. Folge: Ein Aufruf von `claude -p` ohne weitere Angaben könnte künftig nicht mehr auf das Abo zugreifen. Wie man dann ausdrücklich den vollen Modus wählt, steht dort nicht.
- Ohne `--bare` lädt `claude -p` Hooks und MCP-Server des Projektordners ohne Vertrauensabfrage. Das ist keine Bedingung des Herstellers, aber eine Sicherheitsfrage für die App.

Quelle zum Vorrang des Schlüssels: <https://support.claude.com/en/articles/11145838-using-claude-code-with-your-pro-or-max-plan> (undatiert, Abruf 24.12.2026).

### 1.3 Was unklar bleibt und wen man fragen müsste

1. Gilt für eine lokale Oberfläche, die die unveränderte, vom Nutzer installierte und angemeldete Binärdatei mit `claude -p` startet, die Ausnahme für die Anmeldung an der unveränderten Binärdatei, oder das Verbot, Abo-Limits für ein Drittprodukt anzubieten? Die Seiten beantworten das nicht. Adressat: Vertrieb von Anthropic, auf den die Rechtsseite für genau solche Fragen verweist (<https://www.anthropic.com/contact-sales>).
2. Wer stimmt für ein MIT-Projekt den Commercial Terms zu, und wie? Gilt der Abschnitt über Claude Code in Produkten überhaupt, wenn die App nichts vorinstalliert und nichts hostet, sondern nur startet, was der Nutzer installiert hat?
3. Ist eine Oberfläche, die auch Werkzeuge anderer Hersteller steuert, ein konkurrierendes Produkt im Sinne der Consumer Terms oder der Commercial Terms? Anthropic bietet mit der eigenen Desktop-App eine vergleichbare Oberfläche an.
4. Wo endet gewöhnliche, individuelle Nutzung bei unbeaufsichtigten, parallelen Läufen (Orchestrator mit mehreren Sitzungen) mit Abo-Anmeldung?
5. Wann wird `--bare` Vorgabe für `-p`, und bleibt der volle Modus mit Abo-Anmeldung für nicht-interaktive Läufe erhalten?

### 1.4 Risiko in einem Satz

Das Muster des Vorhabens ist auf der Rechtsseite beschrieben und an Auflagen gebunden, aber für die Abo-Nutzung über eine fremde Oberfläche stehen schon im heutigen Wortlaut zwei Stellen ungeklärt gegeneinander (Ausnahme für die unveränderte Binärdatei gegen das Verbot, Abo-Limits für Drittprodukte anzubieten), die Zone war 2026 mehrfach in Bewegung (Drittbericht vom Februar, Hilfeartikel vom Juni und Oktober) und Anthropic darf ohne Ankündigung durchsetzen: mit Abo ein mittleres Risiko aus Auslegung und Änderung, mit API-Schlüssel ein geringes, bei dem nur die Zustimmung zu den Commercial Terms und die Konkurrenzklausel offen bleiben.

### 1.5 Was Dritte berichten (nicht Primärquelle)

- The Register, 20.02.2026 (geöffnet über die Weiterleitung des Verlags): berichtet, Anthropic habe die Rechtsseite klargestellt; die damalige Fassung habe OAuth-Tokens aus Free-, Pro- und Max-Konten in jedem anderen Produkt, Werkzeug oder Dienst einschließlich des Agent SDK untersagt. Einem Anthropic-Ingenieur wird für Januar 2026 die Aussage zugeschrieben, Harnesses Dritter mit Claude-Abos seien nach den Bedingungen verboten und man habe das Vortäuschen des Claude-Code-Harness unterbunden. Der Artikel behandelt weder `claude -p` noch Produkte, die Claude Code als Unterprozess starten. Die heute abgerufene Rechtsseite ist anders gefasst (sie nennt weitere Pläne, hat einen Abschnitt zu Claude Code in Produkten und die Ausnahme für die unveränderte Binärdatei). Wann sie geändert wurde, konnte ich nicht belegen.
  Quelle: <https://www.theregister.com/2026/02/20/anthropic_clarifies_ban_third_party_claude_access>.
- Dokumentation eines Drittwerkzeugs, das die Anmeldung der Claude CLI auf demselben Rechner wiederverwendet (geöffnet am 24.12.2026): Die Seite behauptet keine Erlaubnis von Anthropic, verweist auf keine Anthropic-Quelle und empfiehlt für den Produktivbetrieb einen API-Schlüssel. Eine Zusammenfassung der Suchtreffer hatte sie als Beleg für einen gebilligten Weg über `claude -p` dargestellt; das trägt die Seite nicht.
  Quelle: <https://docs.openclaw.ai/concepts/oauth.md>.
- Nur aus Zusammenfassungen von Suchtreffern, nicht geöffnet und daher unbelegt: Berichte über eine Umstellung im April 2026 (Abo-Limits deckten Harnesses Dritter nicht mehr) und über ein für den 15.06.2026 geplantes eigenes Guthaben für Agent-SDK-Nutzung. Dazu passt der Hilfeartikel aus 1.1 e, der eine angekündigte Änderung als pausiert bezeichnet; die Einzelheiten der Ankündigung stehen dort nicht mehr.

---

## 2 OpenAI (Codex)

### 2.1 Was gilt

**a) Lizenz.** Codex CLI einschließlich des App-Servers ist quelloffen unter Apache 2.0 (Copyright 2025 OpenAI, keine Zusätze in der Lizenzdatei). Die Lizenz erlaubt Nutzung, Änderung und Weitergabe der Software; sie regelt nicht den Zugang zum Dienst und gibt keine Markenrechte.
Quelle: <https://github.com/openai/codex/blob/main/LICENSE> (Abruf 24.12.2026).

**b) App-Server als Integrationsweg.** Die Dokumentation beschreibt den App-Server als die Schnittstelle, über die OpenAI seine eigenen Oberflächen betreibt, und empfiehlt ihn für eine tiefe Integration in ein eigenes Produkt; für Automatisierung und CI verweist sie auf das Codex SDK. Die Umsetzung ist quelloffen. Der Client soll sich beim Start mit seinem eigenen Namen ausweisen (`clientInfo.name`), der auch in den Compliance-Protokollen von Unternehmenskunden erscheint; für Unternehmensintegrationen bittet die Seite darum, sich bei OpenAI in eine Liste bekannter Clients aufnehmen zu lassen. Teile sind als experimentell markiert (WebSocket-Transport, einzelne Methoden).
Ein Beitrag im Entwicklerblog vom 04.02.2026 nennt die Nachfrage interner Teams und externer Partner (dort: JetBrains, Xcode) als Anlass und empfiehlt Clients, Codex über den App-Server anzubinden; die JSON-RPC-Schnittstelle sei rückwärtskompatibel angelegt. Bedingungen oder ein Freigabeverfahren nennt der Beitrag nicht.
Quellen: <https://developers.openai.com/codex/app-server> (leitet weiter auf <https://learn.chatgpt.com/docs/app-server>, undatiert, Abruf 24.12.2026); <https://openai.com/index/unlocking-the-codex-harness/> (04.02.2026).

**c) Anmeldung über den App-Server.** Der Abschnitt zu den Anmelde-Endpunkten der App-Server-Dokumentation kennt Anmeldung per API-Schlüssel, per ChatGPT-Konto (Browser oder Gerätecode, Codex verwaltet die Tokens) und, experimentell, von der Host-App gelieferte ChatGPT-Tokens. Dort steht ein Hinweis, der für das Vorhaben entscheidend ist:

- Wer eine lokale oder quelloffene Anwendung mit der Anmeldung des App-Servers gebaut hat, darf sie weiter nutzen; empfohlen wird der Umstieg auf Sign in with ChatGPT. Der Wortlaut spricht von bereits gebauten Anwendungen; neue erwähnt er nicht.
- Für kommerzielle und gehostete Dienste gilt: „App-server authentication has never been permitted for commercial or hosted services.“ Für diese Fälle sei Sign in with ChatGPT eingeführt worden; die Seite verlinkt eine Warteliste für Partner.
- Der Hinweis trägt kein Datum, definiert kommerziell nicht und sagt nichts zu einer Host-App, die selbst keine Anmeldung auslöst, sondern nur die vorhandene Anmeldung der CLI mitbenutzt.

**d) Sign in with ChatGPT und Abo-Nutzung in Drittprodukten.** Die Entwicklerdokumentation beschreibt einen eigenen, offiziellen Weg:

- Die Anmeldung mit ChatGPT-Konto für Websites und Apps ist derzeit nur für ausgewählte kommerzielle Partner in einer begrenzten Erprobung verfügbar. Die Abo-Nutzung (Anfragen an die Responses API über den ChatGPT-Plan des Nutzers, ohne API-Schlüssel) ist laut Schnellstart für alle Open-Source-Partner und ausgewählte private Clients verfügbar; berechtigt sind Nutzer mit Plus oder Pro. Was ein Open-Source-Partner ist, definieren die gelesenen Seiten nicht. Bezahlte oder entfernt gehostete Apps werden auf ein Interessenformular verwiesen.
- Technisch registriert sich der Client beim ersten Anmelden dynamisch, ohne Client-Geheimnis und ohne Partner-Schlüssel; der Nutzer benennt und autorisiert ihn. Für Codex gibt es eine eigene Anleitung: Die App startet den App-Server mit einem Responses-Anbieter und übergibt das OAuth-Zugriffstoken als Umgebungsvariable an den Unterprozess; die App verwaltet und erneuert das Token selbst. Der Name in `clientInfo` soll zu dem Namen passen, den die App bei der Registrierung angibt.
- Das Fünf-Stunden-Limit von Plus gilt über alle Apps gemeinsam; der Nutzer kann je App die Plan-Nutzung erlauben, ein Wochenlimit setzen und festlegen, ob danach Guthaben verbraucht werden darf.
- Die Bedingungen dazu (gültig ab 04.11.2026) verlangen sinngemäß: eigener App-Name bei Anmeldung und Aktivierung, keine Nachahmung von OpenAI oder anderen Projekten; Tokens nur über den unterstützten Ablauf und mit Zustimmung des Nutzers, dauerhaft nur lokal unter Kontrolle des Nutzers gespeichert; keine Passwörter oder Sitzungs-Cookies abfragen; Anfragen müssen aus der Laufzeitumgebung des Nutzers kommen und nur für ihn und die verbundene App erfolgen; Hintergrundprozesse brauchen ausdrückliche Zustimmung; der Nutzer darf für die Plan-Nutzung nicht zur Kasse gebeten oder zu einer Bezahlversion gedrängt werden; kein Umgehen von Limits, kein Teilen oder Verkaufen. OpenAI darf den Zugang einer App aussetzen. Zur Mitnutzung der CLI-Anmeldung oder zum App-Server sagen diese Bedingungen nichts.
Quellen: <https://developers.openai.com/siwc/quickstart>; <https://developers.openai.com/siwc/token-sharing-open-source>; <https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server>; <https://developers.openai.com/siwc/llms-full.txt> (alle undatiert, Abruf 24.12.2026); <https://openai.com/policies/sign-in-with-chatgpt-terms/> (04.11.2026).

**e) Anmeldearten der CLI.** Die Codex-Dokumentation nennt zwei Wege: Anmeldung mit ChatGPT für den Abo-Zugang, API-Schlüssel für nutzungsbasierte Abrechnung zu den üblichen API-Preisen. Für Automatisierung nennt sie den API-Schlüssel als empfohlenen Standard; ein Verbot der ChatGPT-Anmeldung für Automatisierung steht dort nicht. Anmeldedaten liegen lokal in `~/.codex/auth.json` oder im Schlüsselspeicher des Systems und sind wie ein Passwort zu behandeln. Der Hilfeartikel zur Nutzung mit ChatGPT-Plan nennt App, CLI, IDE-Erweiterung und Web als Zugänge und sagt, Sitzungen mit API-Schlüssel würden getrennt abgerechnet; SDK und App-Server erwähnt er nicht.
Quellen: <https://developers.openai.com/codex/auth> (leitet weiter auf <https://learn.chatgpt.com/codex/auth>); <https://learn.chatgpt.com/codex/sdk>; <https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan> (alle undatiert, Abruf 24.12.2026).

**f) Allgemeine Bedingungen.**

- Terms of Use (aktualisiert 16.01.2026, für ChatGPT-Konten von Einzelpersonen): untersagt sind unter anderem das automatische oder programmatische Auslesen von Daten oder Ausgaben, Reverse Engineering, Verkauf oder Weitergabe der Dienste; Kontozugang darf nicht geteilt werden. Dienste Dritter unterliegen deren eigenen Bedingungen. Eine Klausel zur Nutzung über Drittprodukte gibt es nicht.
  Quelle: <https://openai.com/policies/terms-of-use/>.
- Service Terms (aktualisiert 14.12.2026): Der Abschnitt zu Codex regelt nur, dass Ausgaben Lizenzen Dritter unterliegen können. Ein eigener Abschnitt verweist für Sign in with ChatGPT auf dessen Bedingungen. Bei agentischen Funktionen trägt der Nutzer die Verantwortung für Handlungen in seinem Namen. Keine Regel zur Nutzung von Codex über Drittprodukte.
  Quelle: <https://openai.com/policies/service-terms/>.
- Services Agreement (Stand 01.12.2025, gültig ab 01.01.2026, für API und Geschäftskunden): Kunden dürfen die API in eigene Anwendungen einbauen und Endnutzern bereitstellen. Untersagt: Zugang weiterverkaufen, Zugangsdaten teilen, API-Schlüssel an Dritte geben, Limits und Schutzmechanismen umgehen. Name und Logo der anderen Seite nur mit schriftlicher Erlaubnis.
  Quelle: <https://openai.com/policies/services-agreement/>.
- Usage Policies (gültig ab 17.12.2026): Wer eine Plattform betreibt, die Dritten direkten Zugang zu den Modellen verschafft, braucht vorab Prüfung und Freigabe; das gilt ausdrücklich nicht schon deshalb, weil eine Anwendung die Modelle für ihre Funktionen einbindet. Schutzmechanismen dürfen nicht umgangen werden. Keine Offenlegungs- oder Kennzeichnungspflicht in dem gelesenen Text.
  Quelle: <https://openai.com/policies/usage-policies/>.

**g) Marken und Benennung.** Die Markenrichtlinien (undatiert) erlauben eine sachliche Beschreibung, getrennt vom eigenen Markenauftritt, und verlangen den konkreten Modell- oder Produktnamen statt Sammelbegriffen. Nicht erlaubt: OpenAI-, ChatGPT-, GPT- oder Codex-Namen im eigenen Produktnamen oder Slogan, deren Logos ohne Erlaubnis, Formulierungen, die Partnerschaft oder Billigung andeuten, und die bei anderen Herstellern übliche Angetrieben-von-Formel. Für Anmeldeknöpfe von Sign in with ChatGPT gelten eigene Vorgaben (freigegebene Beschriftungen und Markenelemente).
Quelle: <https://openai.com/brand/> (Abruf 24.12.2026).

**h) Einordnung für das Vorhaben (meine Lesart).** Den App-Server als Unterprozess zu starten ist technisch und nach der Lizenz unproblematisch und entspricht der Empfehlung der Dokumentation. Die Abo-Frage hängt an dem Hinweis aus c): Eine unentgeltliche, lokale Open-Source-App liegt auf der geduldeten Seite, aber der Wortlaut deckt nur bereits gebaute Anwendungen, und OpenAI lenkt sichtbar auf Sign in with ChatGPT um. Dieser offizielle Weg verlangt, dass die App selbst ein OAuth-Token erhält, lokal speichert, erneuert und an den Unterprozess übergibt. Das widerspricht der Prämisse des Vorhabens, keine Tokens zu halten. Ob eine App, die nie selbst eine Anmeldung auslöst und nur den vom Nutzer angemeldeten App-Server startet, überhaupt App-Server-Anmeldung im Sinne des Hinweises nutzt, sagt die Seite nicht.

### 2.2 Abo gegenüber API-Schlüssel

| Fall | Bedingungen | Was die Quellen sagen |
| --- | --- | --- |
| ChatGPT Plus, Pro (Einzelperson) | Terms of Use, Service Terms | Codex ist im Plan enthalten und zählt auf dessen Limits. Abo-Nutzung über den App-Server: für lokale oder quelloffene Anwendungen geduldet (Wortlaut: bereits gebaute), für kommerzielle oder gehostete Dienste nie erlaubt. Offizieller Weg für Drittprodukte: Sign in with ChatGPT mit Plan-Nutzung, für Open-Source-Clients ohne Partner-Schlüssel, mit Nutzerkontrolle je App. |
| ChatGPT Business, Enterprise | Services Agreement, Einstellungen des Workspace | Nutzung folgt Berechtigungen, Aufbewahrung und Datenhaltung des Workspace; der Client-Name erscheint in den Compliance-Protokollen; Unternehmensintegrationen sollen sich als bekannter Client eintragen lassen. Zugriffstokens für Automatisierung gibt es laut Dokumentation nur für Enterprise. |
| API-Schlüssel | Services Agreement | Empfohlener Standard für Automatisierung, Abrechnung zu API-Preisen beim Inhaber. Einbau in eigene Anwendungen ist erlaubt; der Schlüssel gehört dem Nutzer und darf nicht an Dritte gehen. Einige Funktionen, die ChatGPT-Workspace oder Cloud brauchen, fehlen. |

### 2.3 Was unklar bleibt und wen man fragen müsste

1. Gilt die Duldung der App-Server-Anmeldung auch für neue lokale Open-Source-Apps, und wie lange noch? Der Hinweis nennt keine Frist. Ob die Codex-Anbindung dieser App schon als bereits gebaute Anwendung zählt (veröffentlicht und in Gebrauch, bevor der Hinweis erschien), weiß nur der Nutzer; das gehört in die Anfrage an OpenAI.
2. Fällt eine Host-App, die keine Anmeldung auslöst und nur die vorhandene CLI-Anmeldung des Nutzers mitbenutzt, überhaupt unter diesen Hinweis?
3. Was heißt kommerziell: schon ein quelloffenes Projekt mit Spenden, Sponsoren oder einem späteren Bezahlangebot daneben?
4. Was ist ein Open-Source-Partner bei Sign in with ChatGPT: jede quelloffene App, die sich dynamisch registriert, oder nur eingetragene?
5. Erwartet OpenAI von neuen Drittprodukten den Umstieg auf Sign in with ChatGPT, und gibt es dafür eine Variante, bei der die Host-App kein Token hält?

Adressaten: das Interessenformular für Sign in with ChatGPT (<https://openai.com/form/sign-in-with-chatgpt-interest/>, in der App-Server-Dokumentation verlinkt) und der Support von OpenAI. Im Entwicklerforum gibt es eine vergleichbare Anfrage eines quelloffenen Projekts (Frage 08.10.2026, Antwort 09.11.2026 von einem Konto mit Support-Namen): Sign in with ChatGPT sei ein unterstützter Weg für Open-Source-Clients; bei bezahlten oder gehosteten Umsetzungen seien die Zugangsvoraussetzungen der Dokumentation zu beachten. Ob das Konto für OpenAI spricht, ließ sich aus der Seite nicht sicher erkennen; eine Freigabe im Einzelfall enthält die Antwort nicht.
Quelle: <https://community.openai.com/t/codex-login-on-3rd-party-apps/1404507>.

### 2.4 Risiko in einem Satz

Technisch und lizenzrechtlich ist der App-Server der von OpenAI empfohlene Weg und das Risiko gering, die Abo-Nutzung einer unentgeltlichen, lokalen Open-Source-App ist nach heutigem Wortlaut für bereits gebaute Anwendungen geduldet, OpenAI empfiehlt aber den Umstieg auf Sign in with ChatGPT, ohne eine Frist zu nennen; sobald das Projekt bezahlt oder gehostet wird, ist sie über den App-Server nicht erlaubt.

### 2.5 Was Dritte berichten (nicht Primärquelle)

- The Register (20.02.2026, s. 1.5) schreibt OpenAI die Haltung zu, Codex-Abos auch in Harnesses Dritter zu unterstützen. Eine Primärquelle mit dieser allgemeinen Zusage habe ich nicht gefunden; belegt ist nur der Weg über Sign in with ChatGPT und der Hinweis in der App-Server-Dokumentation.
- Nur aus Zusammenfassungen von Suchtreffern, nicht geöffnet und daher unbelegt: ein Bericht über eine Ankündigung vom September 2026, nach der Plus- und Pro-Nutzer ihr Plan-Kontingent in teilnehmenden Werkzeugen Dritter nutzen können (Seite antwortete mit 403).

---

## 3 Kennzeichnung, Marken, automatisierte Nutzung: beide im Vergleich

| Thema | Anthropic | OpenAI |
| --- | --- | --- |
| Produktname | Claude Code und Anthropic nicht im eigenen Produkt-, Funktions- oder Firmennamen, nicht im Logo | OpenAI, ChatGPT, GPT, Codex nicht im Produktnamen oder Slogan, keine Logos |
| Was man sagen darf | in Klartext: das Produkt führt Claude Code aus; kein Eindruck von Billigung oder Partnerschaft | sachliche Beschreibung, welches Produkt oder Modell genutzt wird; keine Partnerschafts- oder Billigungsformeln |
| Erscheinungsbild | eigenes Erscheinungsbild, nichts, was Claude Code nachahmt | keine Nachahmung der ChatGPT-Optik; freigegebene Elemente nur für den Anmeldeknopf |
| Sich ausweisen | Binärdatei unverändert lassen; kein Vortäuschen des hauseigenen Clients (letzteres laut Drittbericht durchgesetzt) | eigener, gleichbleibender Client-Name in `clientInfo`; bei Sign in with ChatGPT eigener App-Name, keine Nachahmung |
| Automatisierte Nutzung mit Abo | dokumentiert (`claude -p`), zählt auf Abo-Limits; Limits setzen gewöhnliche, individuelle Nutzung voraus; `--bare` als künftige Vorgabe nutzt das Abo nicht | nicht verboten; API-Schlüssel als empfohlener Standard für Automatisierung; Hintergrundprozesse bei Plan-Nutzung über Sign in with ChatGPT nur mit ausdrücklicher Zustimmung |
| Kennzeichnung von KI-Inhalten | Offenlegung nur für verbrauchernahe Chatbots und Agenten | keine Pflicht im gelesenen Text |
| Offizieller Weg für Drittprodukte | unveränderte Binärdatei mit Anmeldung durch den Nutzer, unter Auflagen und mit Zustimmung zu den Commercial Terms; Agent SDK mit API-Schlüssel; Abo-Anmeldung im Drittprodukt nur mit vorheriger Freigabe | App-Server und SDK; Abo-Nutzung über Sign in with ChatGPT (Open-Source-Clients ohne Partner-Schlüssel, kommerzielle über Warteliste) |

Leitplanken, die sich aus beiden Quellenlagen unmittelbar ergeben und die das Vorhaben laut Beschreibung schon einhält: nur die unveränderte, vom Nutzer installierte Binärdatei starten; keine Anmeldeart sperren oder erzwingen; Anmeldung nur über den Ablauf des Herstellers; keine Zugangsdaten, Tokens oder Anmeldedateien lesen, kopieren oder weiterreichen; nichts bezahlen, bündeln oder vermitteln; sich gegenüber dem Werkzeug mit eigenem Namen ausweisen; Herstellernamen nur beschreibend in Klartext, nie im Produktnamen.

---

## 4 Quellen, die ich nicht oder nur eingeschränkt öffnen konnte

- <https://thenewstack.io/anthropic-claude-harness-restrictions/> und <https://thenewstack.io/sign-in-with-chatgpt/>: beide HTTP 403, nicht gelesen. Nichts daraus ist hier als Beleg verwendet.
- <https://www.theregister.com/2026/02/20/anthropic_clarifies_ban_third_party_claude_access>: nur über die Weiterleitung des Verlags auf eine Unterdomain gelesen; Drittbericht.
- <https://developers.openai.com/siwc> (Übersicht): lieferte nur ein Inhaltsverzeichnis. Die Aussagen zur Verfügbarkeit stammen aus dem Schnellstart und der Gesamtdatei der Dokumentation.
- <https://developers.openai.com/siwc/llms-full.txt>: sehr lang, in drei Abschnitten gelesen; der Abschnitt zu Token-Laufzeiten war abgeschnitten.
- <https://learn.chatgpt.com/docs/app-server>: sehr lang, in zwei Abschnitten gelesen; der Hinweis zur Anmeldung wurde zweimal gezielt abgefragt, der vollständige Absatz liegt mir nur als Zusammenfassung plus dem einen zitierten Satz vor.
- Hilfeartikel von Anthropic und OpenAI ohne festes Datum (Angaben wie vor kurzem aktualisiert): nur mit Abrufdatum belegbar.
- Stellungnahmen zu vergleichbaren Drittprodukten: je Hersteller eine Websuche; dabei fand sich keine öffentliche Primäraussage von Anthropic oder OpenAI, die ausdrücklich Editoren oder Orchestratoren behandelt, die die offizielle CLI als Unterprozess starten. Beiträge von Mitarbeitern in sozialen Netzwerken habe ich nicht im Original geöffnet; was dazu hier steht, stammt aus dem Drittbericht in 1.5.
- Erinnerungswissen (kein Beleg): Ich erinnere mich, dass Anthropic Anfang 2026 technisch gegen Werkzeuge vorging, die sich als Claude Code ausgaben, und dass mehrere Drittwerkzeuge die Abo-Anmeldung daraufhin entfernten. Das deckt sich mit dem Drittbericht in 1.5, ist aber durch keine hier geöffnete Primärquelle belegt.

## 5 Quellenliste (Primärquellen, Abruf 24.12.2026)

Anthropic:

- Rechtsseite von Claude Code, undatiert: <https://code.claude.com/docs/en/legal-and-compliance>
- Nicht-interaktiver Modus, undatiert: <https://code.claude.com/docs/en/headless>
- Agent SDK, Übersicht, undatiert: <https://code.claude.com/docs/en/agent-sdk/overview>
- Lizenzdatei von Claude Code: <https://github.com/anthropics/claude-code/blob/main/LICENSE.md>
- Consumer Terms, gültig ab 08.10.2025: <https://www.anthropic.com/legal/consumer-terms>
- Commercial Terms, gültig ab 17.06.2025: <https://www.anthropic.com/legal/commercial-terms>
- Usage Policy, gültig ab 08.12.2026: <https://www.anthropic.com/legal/aup>
- Trademark Guidelines, gültig ab 01.08.2024: <https://www.anthropic.com/legal/trademark-guidelines>
- Hilfeartikel Agent SDK mit Claude-Plan, 30.10.2026: <https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan>
- Hilfeartikel Claude Code mit Pro oder Max, undatiert: <https://support.claude.com/en/articles/11145838-using-claude-code-with-your-pro-or-max-plan>

OpenAI:

- Lizenz von Codex (Apache 2.0): <https://github.com/openai/codex/blob/main/LICENSE>
- App-Server, undatiert: <https://learn.chatgpt.com/docs/app-server>
- Entwicklerblog zum App-Server, 04.02.2026: <https://openai.com/index/unlocking-the-codex-harness/>
- Anmeldung bei Codex, undatiert: <https://learn.chatgpt.com/codex/auth>
- Codex SDK, undatiert: <https://learn.chatgpt.com/codex/sdk>
- Sign in with ChatGPT, Schnellstart und Leitfäden, undatiert: <https://developers.openai.com/siwc/quickstart>, <https://developers.openai.com/siwc/token-sharing-open-source>, <https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server>
- Bedingungen für Sign in with ChatGPT, gültig ab 04.11.2026: <https://openai.com/policies/sign-in-with-chatgpt-terms/>
- Terms of Use, aktualisiert 16.01.2026: <https://openai.com/policies/terms-of-use/>
- Service Terms, aktualisiert 14.12.2026: <https://openai.com/policies/service-terms/>
- Services Agreement, gültig ab 01.01.2026: <https://openai.com/policies/services-agreement/>
- Usage Policies, gültig ab 17.12.2026: <https://openai.com/policies/usage-policies/>
- Markenrichtlinien, undatiert: <https://openai.com/brand/>
- Hilfeartikel Codex mit ChatGPT-Plan, undatiert: <https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan>
- Entwicklerforum (Status des antwortenden Kontos nicht gesichert), 08.10. und 09.11.2026: <https://community.openai.com/t/codex-login-on-3rd-party-apps/1404507>

---

## 6 Was der Nutzer entscheiden muss

1. **Vor der Veröffentlichung schriftlich nachfragen?** Bei Anthropic über den Vertrieb (so sieht es die Rechtsseite vor), bei OpenAI über das Interessenformular oder den Support, jeweils mit der genauen Beschreibung: lokal, quelloffen, unentgeltlich, unveränderte Binärdatei, Anmeldung durch den Nutzer, keine Tokens in der App.
   Vorsichtige Empfehlung: ja, kurz und früh. Bis eine Antwort vorliegt, die Abo-Nutzung nicht bewerben, sondern nur beschreiben, dass die App die Anmeldung des jeweiligen Werkzeugs unberührt lässt, und den API-Schlüssel als gleichwertigen Weg dokumentieren.

2. **Wie weit geht unbeaufsichtigter, paralleler Betrieb mit Abo-Anmeldung?** Anthropic knüpft die Abo-Limits an gewöhnliche, individuelle Nutzung und richtet skriptgesteuerte Läufe erkennbar auf API-Schlüssel aus; OpenAI nennt den API-Schlüssel als Standard für Automatisierung.
   Vorsichtige Empfehlung: Sitzungen, die der Nutzer selbst führt, mit jeder Anmeldeart zulassen; für unbeaufsichtigte Läufe (Orchestrator, mehrere Sitzungen zugleich) den API-Schlüssel empfehlen und bei Abo-Anmeldung eine zurückhaltende Vorgabe für Parallelität setzen, ohne eine Anmeldeart zu sperren. Die angekündigte Umstellung von `claude -p` auf `--bare` im Blick behalten.

3. **Codex: beim App-Server mit der vorhandenen CLI-Anmeldung bleiben oder auf Sign in with ChatGPT umstellen?** Der offizielle Weg gibt dem Nutzer Kontrolle je App, verlangt aber, dass die App selbst ein Token hält und erneuert, und bindet sie an eigene Bedingungen.
   Vorsichtige Empfehlung: vorerst beim App-Server bleiben, selbst keine Anmeldung auslösen und keine fremdverwalteten Tokens übergeben; die Umstellung als eigene Architekturentscheidung führen, weil sie den Grundsatz berührt, keine Tokens zu halten, und erst nach der Antwort von OpenAI entscheiden. In der Anfrage angeben, seit wann die Codex-Anbindung veröffentlicht ist, weil die Duldung dem Wortlaut nach bereits gebaute Anwendungen meint.

4. **Bleibt das Projekt dauerhaft unentgeltlich, lokal und ohne gehosteten Dienst, und bleibt der Name frei von Herstellermarken?** Ein Bezahlangebot oder ein gehosteter Dienst kippt die Antwort bei OpenAI (App-Server-Anmeldung nicht erlaubt, Partnerweg nötig, keine Bezahlung für Plan-Nutzung) und verschärft sie bei Anthropic (Commercial Terms, kein Vermitteln).
   Vorsichtige Empfehlung: als Leitplanke festhalten (etwa in einer Architekturentscheidung) und bei jeder Änderung des Geschäftsmodells diese Einordnung neu prüfen; in Texten nur beschreibend formulieren, dass die App die Werkzeuge des Nutzers startet.

## 7 Hinweis

Dies ist eine Zusammenstellung öffentlich abrufbarer Bedingungen und Dokumentation nach bestem Verständnis, keine Rechtsberatung. Die Bedingungen beider Hersteller haben sich 2026 mehrfach geändert und können sich ohne Ankündigung wieder ändern; die Einordnungen in 1.1 h und 2.1 h sind meine Lesart. Verbindlich sind nur der jeweils aktuelle Wortlaut und eine schriftliche Auskunft des Herstellers; für eine belastbare Bewertung braucht es eine Anwältin oder einen Anwalt.

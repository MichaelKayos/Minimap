---
title: "Agents, Actors, and Personas"
description: "Mit KI-Teammitgliedern Ideen ausarbeiten, Akteure und Teams modellieren und Personas anhand von Forschungsnotizen weiterentwickeln."
epic: "agentic-development"
---

# Agents, Actors, and Personas

Wer eine Idee entwickelt, kann sie mit Alex, Robin oder Sam im [Interview](../design-studio/prototype/produktstudio-gesamt/clickdummy.html#ideas) ausarbeiten. Im Wareneingang kann Alex die Perspektive von Mira übernehmen. Der Scanner meldet ein Ereignis, die Warenwirtschaft antwortet. Ob die Annahme über Mira trägt, entscheidet die Person anhand der tatsächlichen Beobachtungen.

**Stand am 16. Dezember 2026.** Interview, Research-Pool, Persona-Versionen und Feedbackübergabe sind in der App zur Prüfung bereit. Teamverwaltung, Perspektivwechsel und technische Testszenarien lassen sich im Clickdummy mit Beispieldaten erkunden. Die automatische Verhaltenssteuerung und die Verbindung zur Agent Inbox sind offene Entwurfsfragen.

## Wer handelt in welchem System?

| Begriff | Beispiel | Was bleibt getrennt? |
|---|---|---|
| Actor | Alex, Jan, Scanner S4 oder Warenwirtschaft | Eine Identität kann in mehreren Systemen und Abläufen unterschiedliche Rollen haben. |
| Agent | Ein adressierbarer Experte in der Agent Inbox | Profil, Rolle, technischer Anbieter und einzelne Ausführung haben eigene Lebenszyklen. Alex bleibt in Interview, Inbox und Whiteboard derselbe Agent. Rechte gelten im jeweiligen Kontext. |
| Persona | Mira in der Frühschicht | Eine versionierte Nutzerperspektive kann von Alex vertreten werden oder als Simulation auftreten. Ihre Antworten sind Hypothesen. |
| Gruppe und Team | „Im Lager“ und „Wareneingang“ | Das Merkmal verbindet die Gruppe. Das gemeinsame Ziel und die verteilten Aufgaben bestimmen das Team. |

## Agents und Inbox

[Übersicht](../design-studio/prototype/produktstudio-gesamt/clickdummy.html#agents) · [Nachrichten](../design-studio/prototype/produktstudio-gesamt/clickdummy.html#inbox) · [Software-Design](specs/agent-runtime.md) · [Quellen und Alternativen](research/agent-runtime/vergleich.md)

Produktentscheidungen vom 16. Dezember 2026 für die nächste Iteration. Der Clickdummy simuliert den Ablauf. Die App verwendet bislang die separaten Interview- und Inbox-Profile.

- **G1** Alex hat eine stabile Agentenidentität. Interaktion, Rolle, Persona-Perspektive und wirksame Rechte hängen vom Einsatz ab.
- **G2** „Agents und Inbox“ ist ein gemeinsamer Bereich mit einem einzigen Ribbon-Symbol und einer Übersicht. Laufende Aufträge, Rückfragen und Freigaben stehen vor der Profilpflege.
- **G3** Ein Fenster zeigt ausschließlich den aktuell geöffneten Projektordner. Ein verbundener Worktree erweitert den sichtbaren Umfang nicht.
- **G4** Bei einer Konsultation kann die Person unter „Agents und Inbox“ Empfänger, Kontext und Rechte prüfen und einmalig erlauben oder ablehnen. Inhaltliche Änderungen prüft sie im zuständigen Werkzeug.
- **G5** Nachrichten und Aufträge teilen die Übersicht des aktuellen Projektordners. „Braucht dich“ zählt jede offene Entscheidung einmal. Lesen, Antworten und Freigeben sind getrennte Aktionen.
- **G6** [KI-Profile](../design-studio/prototype/produktstudio-gesamt/clickdummy.html#actors) und [Akteure & Teams](../design-studio/prototype/produktstudio-gesamt/clickdummy.html#team) sind in „Agents und Inbox“ zu Hause. Im Studio bleiben die Actor-Auswahl, der Gesprächsverlauf und die fachlichen Werkzeuge.
- **G7** Aufträge, Inbox, Verwaltung und Profile lassen sich unabhängig einklappen. Ein Profil öffnet eine [eigene Gesprächsseite](../design-studio/prototype/produktstudio-gesamt/clickdummy.html#profile=0). Der Composer für eine neue Nachricht steht im Vordergrund. Frühere Gespräche mit diesem Agenten lassen sich darüber fortsetzen. Die Profilpflege ist eine eigene Aktion.
- **G8** „KI-Profile“ dient der Bearbeitung, „Akteure & Teams“ der Zugehörigkeit und „Direktchat“ dem Schreiben. Der Composer bleibt beim Profil- und Gesprächswechsel unten verankert. Profil und Gesprächsliste oder Verlauf stehen darüber.
- **G9** Der Profilchat erhält die Funktionen des Native-Session-Composers. Der jeweilige Anbieter und die tatsächlich erteilten Berechtigungen bestimmen, welche Aktionen zulässig sind. Der blinkende Cursor ist der einzige Fokusindikator des Chatfelds.
- **G10** Standardaufgaben sind eine Liste je Projektordner. Die Person kann eine Vorlage allen oder einzelnen Agents anbieten. Die Auswahl fügt bearbeitbaren Text ein. Ein vorhandener Entwurf darf nur bewusst ersetzt oder ergänzt werden. Allein die Auswahl startet keinen Auftrag.
- **G11** [KI-Profile](../design-studio/prototype/produktstudio-gesamt/clickdummy.html#actors) bietet fünf Bereiche. Persönlichkeit, Fähigkeiten, Ziele, Gedächtnis und Verhalten gehören zu einem Agenten. Fachkompetenzen, Skills und Werkzeuge sind getrennt. Keine Auswahl im Editor erteilt ein Zugriffsrecht.
- **G12** Das Gedächtnis darf selbstständig im aktuellen Projekt lernen. Einträge sind sichtbar, bearbeitbar und entfernbar. Sie gehen nicht in Vorlagen oder andere Projekte über. Freigaben und globale Profiländerungen bleiben eigene Entscheidungen.
- **G13** Ziele sind priorisiert und haben prüfbare Erfolgskriterien. Im [visuellen Behavior Tree](../design-studio/prototype/produktstudio-gesamt/clickdummy.html#actors&tab=4) kann die Person Bedingungen und Aktionen einfügen, Äste verschieben und die Entscheidung Schritt für Schritt mit Begründung und Ziel prüfen. Die technische Laufzeit bleibt offen.
- **G14** Direktchat steht unter „Braucht dich“. Favorisierte Profile stehen am Anfang der Direktchat-Liste und werden mit ihr eingeklappt. Der Interview-Standard bleibt unabhängig.
- **G15** Neue Äste stehen vor dem ersten Auffangast „Immer“. Wer einen Ast manuell dahinter verschiebt, erhält eine Warnung und kann die Reihenfolge beibehalten oder korrigieren.
- **G16** Das Testergebnis zeigt zuerst die gewählte Aktion mit Ziel und Erfolgskriterium. Geprüfte Alternativen und ihre Ausschlussgründe lassen sich darunter aufklappen.
- **G17** Unter „Aufträge“ nutzt das [Kanban-Board](../design-studio/prototype/produktstudio-gesamt/clickdummy.html#jobs) die Darstellung des Feature-Boards mit Inbox, Bereit, Läuft, Braucht dich und Beendet. Ein Titel genügt. Die Person kann den vorausgewählten Agent wechseln und klärt das Ziel im zugehörigen Direktchat.
- **G18** Sobald genügend Informationen vorliegen, ist der Auftrag bereit. Bei Always-on wechselt er automatisch nach „Läuft“, sobald der Agent frei ist. Erforderliche Rechte und fachliche Freigaben bleiben getrennt. Rückfragen landen einmal unter „Braucht dich“.
- **G19** Jede Karte öffnet die [Auftragsdetails](../design-studio/prototype/produktstudio-gesamt/clickdummy.html#job=scan). Der Direktchat ist die Hauptfläche. Rechts stehen Auftrag, Arbeitsschritte mit aktuellem Schritt, Zwischenstände und Ergebnisse. Eine Vorschau lässt sich im Chat zitieren, ohne den Entwurf zu überschreiben.
- **G20** Jeder Agent führt ein eigenes Backlog. Der einzige Einstieg ist „Backlog“ oben rechts im [Direktchat des Agents](../design-studio/prototype/produktstudio-gesamt/clickdummy.html#profile=0). Er begründet seine Priorisierung und beginnt bei aktiviertem Always-on selbstständig mit dem nächsten bereiten Auftrag. Die Person kann die Reihenfolge ändern. Pro Agent läuft höchstens ein Auftrag. Verschiedene Agents dürfen gleichzeitig arbeiten.
- **G21** Wartet ein Auftrag auf eine Antwort, kann der Agent den nächsten bereiten Auftrag übernehmen. Nach der Klärung wird der wartende Auftrag wieder eingeordnet. Ein laufender Auftrag wird dadurch nicht unterbrochen. Freigaben bleiben auf ihren jeweiligen Zweck begrenzt.
- **G22** „Always-on-Agent“ ist eine Einstellung pro KI-Profil. Der Agent arbeitet sein eigenes Backlog selbstständig ab. Ohne Always-on genügt ein Start für die gesamte Warteschlange. Sobald kein Auftrag mehr läuft oder bereit ist, endet der Durchlauf. Der Wechsel des Modus beendet keinen laufenden Auftrag.
- **G23** Ein Agent kann wiederkehrende Aufgaben erhalten. Der Zeitplan erzeugt fällige Aufträge im persönlichen Backlog. Die Einstellung Always-on regelt den Start. Die [Zeitpläne](issues/60-wiederkehrende-aufgaben.md) unterstützen Minuten- und Stundenintervalle sowie tägliche und wöchentliche Termine mit Uhrzeit und Wochentagen. Ist der vorherige Auftrag noch offen, wird der Termin übersprungen und im Verlauf vermerkt.
- **G24** Eine wiederkehrende Aufgabe im Chat führt zu einem Zeitplanvorschlag. Fehlende Angaben klärt der Agent im Gespräch. Erst „Aktivieren“ legt den Zeitplan an. Anpassen und Verwerfen erzeugen keinen Auftrag.
- **G25** Der Always-on-Schalter im persönlichen Backlog und die Einstellung im KI-Profil teilen denselben gespeicherten Wert. Der Schalter im Backlog wirkt sofort. Andere Profilentwürfe bleiben unberührt.
- **G26** In der Direktchat-Liste stehen Statuspunkt und Statuswort vor dem Favoritenstern. Sie zeigen die aktuelle Tätigkeit. Always-on ist eine separate Einstellung.
- **G27** Studio, Direktchat, Auftragschat und Inbox nutzen die [nativen Vue-Komponenten für Gesprächsverlauf und Composer](../design-studio/prototype/produktstudio-gesamt/README.md#originalkomponenten-für-chat-und-verlauf). Der jeweilige Gesprächskontext bestimmt Entwurf und Nachrichten. Die Browserprobe simuliert Sitzungen lokal.

## Pläne und Entwürfe

- [Minimap-Agenten: Mini-Brain, Big-Brain, Laufzeit und Harness](specs/minimap-agenten.md) (2026-12-20, Entwurf): Agent wie ein NPC mit Verhaltensbaum und angebundenem LLM, mitgelieferter Agent, Module und Grenzen, Zusammenstöße mit PR #115; Tickets 69–71.
- [Akteure, Teams und Nutzerperspektiven](specs/akteure.md) beschreibt Systemgrenzen, Datengrundlage und Simulationen am Beispiel des Wareneingangs.
- [Zusammenarbeit mit KI-Teammitgliedern](specs/zusammenarbeit.md) beschreibt Präsenz, Projektwissen, Delegation, Rechte, Vorlagen und die offenen Architekturvarianten.
- [Interview und Freigabe](specs/ideation-interview.md) dokumentiert den Weg von der ersten Nachricht zum überarbeiteten Entwurf und die geplante Übergabe.
- [Research, Personas und Evidenz](specs/research-im-studio.md) enthält R1–R6, Ablage und Prüffälle für die Weiterentwicklung von Personas.
- [Gemeinsamer Clickdummy](../design-studio/prototype/produktstudio-gesamt/README.md) verbindet [KI-Profile](../design-studio/prototype/produktstudio-gesamt/clickdummy.html#actors), [Teams](../design-studio/prototype/produktstudio-gesamt/clickdummy.html#team), [Personas](../design-studio/prototype/produktstudio-gesamt/clickdummy.html#persona), [Quellen](../design-studio/prototype/produktstudio-gesamt/clickdummy.html#pool) und [Testplan](../design-studio/prototype/produktstudio-gesamt/clickdummy.html#testplan). Der [Einzelentwurf](prototype/akteure/README.md) bleibt als Referenz für die erste Research-Runde erhalten.
- [Forschungsbericht](../../docs/produktstudio-research.md) und [Studio-Handbuch](../../docs/produktstudio.md) ordnen die Arbeit in den gesamten Produktablauf ein.

## Tickets

Am 16. Dezember 2026 aus Design Studio übernommen. Die Nummern 29–38 bleiben für die Zuordnung zu den bestehenden Commits erhalten. „Früher“ nennt den bisherigen Schlüssel. Der [direkte Weg zum spielbaren Prototyp](../design-studio/issues/28-idee-bis-zur-zweiten-version.md) bleibt bei Design Studio. Die Umorganisation ändert weder App-Daten noch die Freigabe eines Modellauftrags.

### In der Prüfspalte

- [38 · Direkt im Ideation-Chat beginnen und ein Interview lokal fortsetzen](issues/38-ideation-interviews.md)
- [29 · Forschungsnotizen im lokalen Pool sammeln](issues/29-research-pool.md)
- [30 · Personas im Projekt anlegen und bearbeiten](issues/30-personas-im-projekt.md)
- [31 · Eine Notiz mehreren Personas zuordnen](issues/31-notizen-zuordnen.md)
- [36 · Persona-Entwürfe freigeben, vergleichen und wieder aufgreifen](issues/36-persona-versionen.md)
- [37 · Quellen je Persona-Version bewerten und lokal nachvollziehen](issues/37-evidenz-je-version.md)
- [32 · Eigene Erkenntnis ins Feedback eines Entwurfs übernehmen](issues/32-erkenntnis-ins-feedback.md)
- [33 · Ein ausgewähltes Interviewzitat bewusst ergänzen](issues/33-originalzitat-auswaehlen.md)

### Offene Discovery

Die folgenden Fragen stehen in Clarify. Eine Freigabe zur Umsetzung erfordert eine dokumentierte Entscheidung und ein eigenes prüfbares Bauticket.

**Identität, Teams und Simulation**

- [39 · Actor, Rolle und ausführenden Agenten zuordnen](issues/39-identitaet-und-agenten.md)
- [40 · Gruppen und Teams mit mehreren Mitgliedschaften entwerfen](issues/40-gruppen-und-teams.md)
- [41 · Zwischen Perspektivwechsel und simulierter Persona wählen](issues/41-persona-perspektive.md)
- [42 · Externe Systeme und Maschinen im Ablauf simulieren](issues/42-systeme-und-maschinen.md)

**Zusammenarbeit und Agentensteuerung**

- [43 · Eigene Actors gestalten und Vorlagen austauschen](issues/43-actor-bibliothek.md)
- [44 · Situative Eigeninitiative am Whiteboard abstimmen](issues/44-initiative-am-board.md)
- [45 · Experten mit begrenztem Kontext hinzuziehen](issues/45-experten-hinzuziehen.md)
- [46 · Zeigen, Zeichnen und Sprache in einer Sitzung verbinden](issues/46-zeigen-und-sprechen.md)
- [47 · Lernvorschläge prüfen und projektgebundenes Wissen trennen](issues/47-lernen-und-gedaechtnis.md)
- [48 · Weiterarbeit und Stopp bei Abwesenheit festlegen](issues/48-auftragsgrenzen.md)
- [49 · Ereignisregeln, Behavior Trees und GOAP vergleichen](issues/49-verhaltenssteuerung.md)

**Evidenz, Nutzungssituationen und Testmethoden**

- [34 · Gegenbelege an einer Persona durchspielen](issues/34-gegenbelege-im-clickdummy.md)
- [35 · Von der Journey zum wiederholbaren Test](issues/35-journey-zum-test.md)
- [50 · Forschungsnotizen zu Themen und Journey-Schritten verbinden](issues/50-affinity-und-journey.md)
- [51 · Nutzungssituationen und Zugriff auf Persona-Quellen klären](issues/51-kontext-und-datenschutz.md)

**Übergaben im Feature-Lebenszyklus**

- [52 · Interview an Feature Research und den ersten User Flow übergeben](issues/52-research-uebergabe.md)
- [53 · Actor-Beiträge vom Entwurf bis zur Abnahme verfolgen](issues/53-begleitung-bis-abnahme.md)

**Leitstelle und Ausführung**

- [54 · Agents und Inbox als gemeinsamen Bereich prüfen](issues/54-agents-leitstelle.md)
- [55 · Eine Konsultation genau einmal erlauben](issues/55-konsultation-freigeben.md)
- [56 · Wiederanlauf und Ausführungsgrenzen vergleichen](issues/56-runtime-vergleich.md)
- [57 · Profil-Composer und Standardaufgaben gegen die native Session prüfen](issues/57-profil-composer.md)
- [58 · Agent-Editor und Entscheidungsweg prüfen](issues/58-agent-editor.md)
- [59 · Auftragsboard und Klärung im Direktchat](issues/59-auftragsboard.md)
- [60 · Always-on und wiederkehrende Aufgaben](issues/60-wiederkehrende-aufgaben.md)
- [61 · Vom Interview über die Research zum ersten klickbaren Flow](issues/61-research-zum-flow.md)
- [62 · Elementfeedback gemeinsam zur nächsten Version entwickeln](issues/62-elementfeedback.md)
- [63 · Gemeinsame Index- und CRUD-Ansichten](issues/63-index-und-verwaltung.md)
- [64 · Feature-Arbeitsfläche mit Agentenchat](issues/64-feature-arbeitsflaeche.md)
- [65 · Visuelle User Flows und interaktive Tests](issues/65-user-flow-ansichten.md)
- [66 · Eigene Verzweigungen modellieren und prüfen](issues/66-flow-verzweigungen.md)
- [67 · Spielbare Prototypen aus verzweigten Flows](issues/67-flow-prototyp.md)

## Zusammenarbeit und Grenzen

- **K1** Persönliche Actor-Profile können eine eigene Arbeitsweise, Stimme, visuelle Präsenz und importierbare Vorlagen haben. Projektwissen, Erinnerungen, Schlüssel und Rechte bleiben außerhalb geteilter Vorlagen. Die erste App-Version bietet die drei Profile aus I12.
- **K2** Zeigen, Erklären und Zeichnen können parallel stattfinden. Der Actor macht seine Tätigkeit sichtbar, klärt Mehrdeutigkeiten und kann im erlaubten Rahmen Experten konsultieren. Ein Rollenwechsel oder eine Einladung erweitert keine Rechte.
- **K3** Die Person prüft dauerhafte Änderungen an Profil, Entwurf und Projekt. Vor Übernahme werden Auswahl, Ausgangsstand und Berechtigung erneut geprüft. Bei Abwesenheit läuft nur ein ausdrücklich erteilter Auftrag innerhalb seiner Grenzen weiter.
- **K4** Für einen Vergleich der Steuerungsmodelle müssen dieselben Ereignisse und aufgezeichneten Ergebnisse wiederverwendbar sein. Einfache Regeln, Behavior Trees und GOAP sind Kandidaten. Die Prüfung zulässiger Änderungen bleibt außerhalb des Modells.

## Akteure und Research

Die folgenden Entscheidungen gehören zum [Domänenentwurf](specs/akteure.md) und zum [separaten Clickdummy](prototype/akteure/README.md). Sie erweitern den Umfang von [Design Studio 28](../design-studio/issues/28-idee-bis-zur-zweiten-version.md) nicht.

- **A1** Menschen, KI-Teammitglieder, Maschinen und Systeme erhalten eine Identität und je nach Zusammenhang unterschiedliche Rollen.
- **A2** Gruppen bündeln nach Merkmalen. Teams arbeiten mit einem gemeinsamen Ziel und Rollen. Mehrfachmitgliedschaften sind möglich.
- **A3** In einer Sitzung darf ein Actor aus Sicht einer Persona sprechen oder die Persona selbst als Simulation teilnehmen. Die Herkunft bleibt sichtbar.
- **A4** Technische Beteiligte lassen sich mit definierten Antworten, Verzögerungen und Fehlern ohne echte Anbindung erproben.
- **A5** Die erste Methodenkette verbindet Interview und Beobachtung, Affinity Mapping, Journey Map und Usability-Test.
- **A6** Notizen lassen sich direkt an der Persona und im gemeinsamen Research-Pool erfassen. Eine Quelle kann mehreren Personas zugeordnet sein oder zunächst ohne Zuordnung bleiben.
- **A7** Die nächste Lieferung beginnt mit Research-Pool und Personas im Studio. Anschließend gelangen ausgewählte Erkenntnisse und auf Wunsch einzelne Originalzitate in den Feedbackentwurf einer konkreten Version.
- **A8** Personas sind Projektdateien. Rohnotizen bleiben in den lokalen App-Daten der jeweiligen Umgebung. Ein Zitat verlässt diesen Bereich nur durch bewusste Auswahl und die Freigabe des Feedbacks.
- **A9** Discovery und Umsetzung laufen parallel. Vollständig entschiedene und prüfbare Umsetzungstickets kommen direkt nach Ready. Offene Abhängigkeiten stehen unter `Blocked by`.
- **A10** Eine Persona entwickelt sich anhand ihrer Quellen weiter. Die KI darf Gegenbelege und alternative Erklärungen vorschlagen. Die Person bewertet die Aussage und entscheidet über die Freigabe. Frühere Stände bleiben vergleichbar und lassen sich als neuer Entwurf aufgreifen.
- **A11** Im Projekt teilen wir freigegebene Persona-Stände, den Vertrauensgrad und den Entscheidungsgrund. Rohnotizen und ihre Zuordnung zu den einzelnen Ständen bleiben lokal in der jeweiligen Umgebung. Der Freigabeschritt kennzeichnet den geteilten Wortlaut. Die Simulation einer Persona ist kein Beleg.
- **A12** Die [gemeinsame Arbeitsfläche](../design-studio/prototype/produktstudio-gesamt/README.md) ist der Einstieg für weitere Clickdummy-Runden. Die bisherigen Einzelstände bleiben als Referenz für bereits zugeschnittene Tickets erhalten.
- **A13** Ein wiederholbarer Test übernimmt Aufgabe, Persona-Version, Variante und die geplanten Ereignisse. Technische Beteiligte, Schritt, Ausgangslage, erwartete Menge und Antwortzeit gehören zum Versuchsaufbau. Vorherige Ergebnisse sind während des eigenen Durchlaufs ausgeblendet. Der geteilte Testplan enthält weder Ergebnisse noch Forschungsnotizen.

## Ideation · freigegebener Einstieg

Die Entscheidungen bauen auf [P1 und P2](../design-studio/spec.md) auf. Ticket 38 endet beim geprüften Entwurf. Die Übergabe aus I4 und I5 ist im gemeinsamen Clickdummy erprobt.

- **I1** Die Ideation-Startseite bietet sofort den Chat. „Idee ausarbeiten“ im Feature Backlog und die globale Aktion öffnen denselben Einstieg. Erst die erste gesendete Nachricht legt eine Refinement-Session mit Arbeitsentwurf an. Der leere Chat bleibt folgenlos.
- **I2** „Interview fortsetzen“ steht unter der Eingabe. Gesprächsverlauf, editierbarer Entwurf und noch nicht gesendete Antwort bleiben lokal je Projektordner erhalten. Ein Entwurf ist kein Feature im Backlog.
- **I3** Der Actor interviewt die Person schrittweise. Der gleichzeitig bearbeitbare Entwurf trennt Idee, Problem, Zielgruppe, gewünschtes Ergebnis, bisherigen Ablauf, Annahmen, offene Fragen und den gewünschten ersten Nutzerweg. Der Wortlaut des Gesprächs bleibt beim Bearbeiten der Definition erhalten.
- **I4** „In Feature umwandeln“ legt sofort ein neues Feature an. Erst die separate Bestätigung am Feature startet die Research auf Basis der geprüften Fassung. Der Prozess orientiert sich an `feature-discovery-research`.
- **I5** Der Actor schlägt auf Grundlage der Research einen konkreten ersten User Flow vor. Die Person ändert Schritte und Reihenfolge, wählt Erkenntnisse, prüft den Auftrag und gibt die Übergabe an `ui-clickdummy` ausdrücklich frei. Eine spätere Änderung am Interview ändert keinen bereits freigegebenen Auftrag.
- **I6** Chat-Eingaben im Clickdummy bleiben bei Hover, Tastaturfokus und gedrückter Maustaste unverändert. Nur der blinkende Textcursor zeigt die aktive Eingabe. Schaltflächen und gewöhnliche Formulare behalten ihre Fokusmarkierung.
- **I7** Das lokale Interview umfasst Gesprächsverlauf, bearbeitete Definition und die noch nicht gesendete Antwort. Der Projektordner trennt die Daten auch nach dem Neustart. Die erste ungesendete Idee erzeugt noch keine Session.
- **I8** Alternativ lässt sich ein Entwurf ausdrücklich einem bestehenden Feature zuordnen. Weitere Research-Runden erhalten die Feature-ID und die bisherigen Fassungen.
- **I9** Das Studio nutzt das App-Ribbon aus PR #65. Das linke Panel führt von Ideation und Entwürfen über die Features mit ihren Werkzeugen zu den Prototypen.
- **I10** Der Projektkontext steht fest. Der Chevron am Actor-Namen öffnet die Auswahl. Der Haken zeigt die aktuelle Auswahl, der Stern setzt den Projektstandard. Bereits begonnene Interviews behalten ihren Actor.
- **I11** Der erste Versand legt das Gespräch lokal an. Die Person gibt den ersten Modellaufruf einmal je Interview für den gewählten Anbieter frei. Folgeantworten gehen an denselben Anbieter. Ein Wechsel benötigt eine neue Freigabe. Die Zustimmung umfasst weder Research noch die Erzeugung eines Clickdummys.
- **I12** Alex, Robin und Sam bilden die erste Auswahl. Der Projektstandard und die Eigeninitiative je Actor sind einstellbar. Die drei Stufen sind „Auf Nachfrage“, „Hinweise am Entwurf“ und „Aktiv im Gespräch“. Auf der höchsten Stufe ergänzt der Actor Vor- und Nachteile direkt am Hinweis. Nur die Person wechselt das Thema. Eigene Vorlagen folgen später.
- **I13** Hypothese und kombinierbare Richtungen bleiben bis zur Antwort im Gespräch. Der Entwurf wächst abschnittsweise. Überschrift und „Abschnitt ergänzen“ öffnen den Editor im Dialog. Erst die Bestätigung ändert den Text. Der Chat behält seine ursprüngliche Frage und die begonnene Antwort.
- **I14** Hinweise starten zweizeilig eingeklappt. Ausblenden ist umkehrbar. Wer eine Vertiefung mit angefangener Antwort wählt, sendet diese zuerst. Vorschläge bleiben bis zur Übernahme getrennt. Details im [Interviewablauf](specs/ideation-interview.md).
- **I15** Nach dem ausdrücklichen Start läuft die Research im Hintergrund. Das Interview bleibt offen. Der Auftrag nutzt eine Kopie des Entwurfs und die bestätigte Prüffrage. Der Actor meldet den fertigen Vorschlag am Gespräch, ohne eine angefangene Antwort zu verändern oder die Ansicht zu wechseln.
- **I16** Beim Prüfen des Vorschlags stehen links Chat und Research-Beiträge, rechts die editierbare Schrittfolge. Die Person kann Alternativen vergleichen, Schritte umordnen und den Vorschlag im Gespräch präzisieren. Die Freigabe übergibt die gewählte Variante, die Schrittfolge, die ausgewählten Beiträge und den Text der Hauptaktion. [Prüfweg 61](issues/61-research-zum-flow.md)
- **I17** Nur im Kommentarmodus wählt ein Klick das Element statt seiner Aktion. Jeder Kommentar gehört zu einer Version und hält den Testzustand fest. „Zustand ansehen“ öffnet eine Kopie. „Zurück zum Test“ führt zum eigenen laufenden Versuch zurück.
- **I18** Die Person sammelt Kommentare und bespricht sie mit dem Agenten. Der gemeinsame Änderungsvorschlag lässt sich im Prototyp zwischen Original und Vorschau vergleichen und weiter verfeinern. Erst die Freigabe erzeugt eine neue spielbare Version. [Prüfweg 62](issues/62-elementfeedback.md)
- **I19** Im vorbereiteten Muster folgt der Testfortschritt den tatsächlichen Aktionen. Der eigene Leitfaden bleibt separat aufklappbar. In der freien Schrittfolge gehört jeder Schritt zum Test.
- **I20** Die zweite Version ist sofort spielbar. Die Änderungsliste nennt die freigegebenen Anpassungen mit Gründen und führt zur damaligen Diskussion. [Impeccable-Review und Nachprüfung](research/agent-runtime/review-studio-flow.md)
- **I21** Ideation und Suche bleiben oben in der Studio-Sidebar sichtbar. Entwürfe, Features und Prototypen lassen sich getrennt einklappen. „Alle anzeigen“ öffnet den zugehörigen Index. Die Suche erfasst auch eingeklappte und nicht favorisierte Einträge.
- **I22** Ein Prototyp hat genau eine Zeile. Sie öffnet die neueste Version. Frühere Versionen sind im Verlauf und in der Versionsauswahl dieses Prototyps erreichbar. [Großer Beispielbestand](../design-studio/prototype/produktstudio-gesamt/clickdummy.html?bestand=gross#ideas)
- **I23** Entwürfe, Features und Prototypen lassen sich einzeln favorisieren. Favoriten werden mit ihrem Abschnitt eingeklappt. Der Stern eines Prototyps gilt für alle Versionen.
- **I24** Ohne Suchbegriff enthält jeder ausgeklappte Abschnitt ausschließlich seine aktiven Favoriten und „Alle anzeigen“. Ein Abschnitt ohne Favoriten bietet direkt den Weg zum Index.
- **I25** „Alle anzeigen“ öffnet den Index der jeweiligen Art im Hauptbereich. Entwürfe, Features und Prototypen teilen [Index und CRUD-Ansicht](specs/index-und-verwaltung.md) als wiederverwendbares Muster für die App.
- **I26** Archivieren und Wiederherstellen betreffen jeweils nur einen Eintrag. Verknüpfungen bleiben erhalten. Die Archivierung eines Prototyps gilt für seine gesamte Versionsfamilie.
- **I27** Das neue Feature wird automatisch favorisiert. Der Entwurf entfällt als eigener Eintrag. Interview, offene Antwort, Anzeigename und Notiz bleiben am Feature erhalten. Bis zum ersten Research-Start zeigt die Verwaltung „Research offen“.
- **I28** Der Feature-Name öffnet eine breite Arbeitsfläche mit Research, User Flows und Prototypen. Rechts beginnt ein eigener Chat mit dem Agenten. Die bisherige Definition liefert den Kontext. Der Verlauf des Interviews bleibt getrennt erreichbar.
- **I29** Im Feature-Chat lassen sich neue Flows und Änderungen an bestehenden Flows vorschlagen. Die Person prüft und bearbeitet den Vorschlag vor der Übernahme. Änderungen an bestehenden Flows erzeugen eine neue Version. Prototypen ändern sich dabei nicht.
- **I30** Jede aktive Prototypfamilie erscheint genau einmal mit ihrer neuesten Fassung. Der Weg aus Research, Flow-Editor, Interview und Prototyp führt zum zugehörigen Feature zurück. [Arbeitsfläche](issues/64-feature-arbeitsflaeche.md)
- **I31** Die Übersicht am Feature öffnet den visuellen Ablauf mit Schrittdetails. Im interaktiven Test werden gewählte Wege und Systemreaktionen sichtbar. Wareneingang, Dateiwechsel und Warenkorb teilen sind getrennte Demos.
- **I32** Der Board-Chat schwebt unten auf der Arbeitsfläche. Das Sparkle-Symbol schaltet ihn ein und aus, die Uhr zeigt den Verlauf. Der Kontext folgt der Auswahl und lässt sich weiter eingrenzen. Siehe [Abstimmung Whiteboards](specs/zusammenarbeit.md#board-chat-und-flow-übergabe).
- **I33** Ein Schritt wird im Diagramm zur Entscheidung. Benannte Ausgänge führen zu einem neuen oder vorhandenen Schritt, einem Ende oder einem früheren Schritt. Der Test folgt dem gewählten Weg. Die Freigabe versioniert alle Wege gemeinsam.
- **I34** Der Agent prüft auf Wunsch zuerst den gesamten erreichbaren Flow auf fehlende Wege. Vorschläge lassen sich im Chat verfeinern und direkt an der Entscheidung durchspielen. Erst die ausdrückliche Übernahme erzeugt die nächste Fassung. Im Detail bleibt der bearbeitete Weg lesbar. „Übersicht“ passt den gesamten Ablauf ein. Standardmäßig startet der Test an der bearbeiteten Entscheidung. Der Test ab dem Einstieg ist zusätzlich verfügbar. Beide folgen der gewählten Fassung.
- **I35** „Prototyp erstellen“ öffnet alle erreichbaren Wege einer gespeicherten Flow-Fassung mit einem Klick. Die Quelle bleibt verknüpft. Eine geänderte Fassung erzeugt eine weitere Prototyp-Version. Im Prototyp wählt die Person die Aktionen selbst. Die Wegübersicht stellt besuchte Entscheidungen samt Eingaben wieder her. Die drei Demos erhalten fachliche Bedienelemente, eigene Schritte einfache interaktive Screens. „Im Flow testen“ bleibt im Diagramm. „Anderen Weg ausprobieren“ führt zur letzten Entscheidung. Die Rückkehr über die Quelle erhält die gewählte Prototyp-Version. Beim erneuten Erstellen werden freigegebene Änderungen an unveränderten Elementen übernommen. Unsichere Zuordnungen bleiben zur Prüfung sichtbar.

[Rundgang durch die Ideation](../design-studio/prototype/produktstudio-gesamt/README.md) · [Entscheidungen und offene Fragen](specs/ideation-interview.md)

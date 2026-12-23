# Workflows im Canvas

**Freigegeben am 12.12.2026** · Geprüfte Fassung `07f9632a6` · [Abnahme Q91](../../spec.md#abnahme)

[Clickdummy öffnen](clickdummy.html) · [Entscheidungen Q1–90](../../spec.md) · [Produktprüfung und Messwerte](review.md)

Die HTML-Datei läuft direkt im Desktop-Browser, ohne Server oder Installation. Oben rechts zwischen Deutsch und Englisch wechseln. „Prototyp“ öffnet die Beispieldaten, die Liste simulierter Schreibvorgänge und „Zurücksetzen“. Neu laden verwirft Änderungen. Nur die Wahl zwischen Liste und Galerie bleibt im Browser erhalten.

## Rundgang

1. [Bibliothek](clickdummy.html#de) öffnen. Die Karten zeigen das tatsächliche Modell im Kleinformat. Auf die Vorschau klicken, über das Statuswort direkt in einen aktiven Lauf wechseln. Über das Menü duplizieren, Versionen vergleichen, dokumentieren, exportieren oder archivieren.
2. [Recherche konfigurieren](clickdummy.html#de&edit=0&node=1). Agent und Skill wählen, Variablen einfügen, „Bearbeiten“ für das große Promptfeld öffnen und den Test mit Beispieldaten starten. Unter „Konfiguration“ die Ausgabe festlegen. „Erweitert“ enthält Wiederholungen und Isolation.
3. [Leere Fläche](clickdummy.html#de&dialog=new) wählen, Namen bestätigen, Start aus der Palette auf die Fläche ziehen. Mit dem Plus am gewählten Element eine Agentenaufgabe und danach ein Ende einfügen. Zum manuellen Verbinden eine Aufgabe anklicken, „Verbinden“ wählen und auf das Ziel klicken. Eine Linie anklicken, um Ziel und Bedingung zu ändern. Mit Entf löschen, mit Strg/Cmd+Z zurückgehen, mit Strg/Cmd+Umschalt+Z wiederholen. Mausrad zoomt, Ziehen am Raster verschiebt die Ansicht. Zum Einpassen unten links klicken. Enter oder Leertaste wählt einen fokussierten Knoten oder eine Verbindung. F6 wechselt zwischen Knoten und Inspektor.
4. [Veröffentlichen](clickdummy.html#de&dialog=publish) zeigt Ausgangs- und Zielversion. Erst beim [Start](clickdummy.html#de&dialog=start) die lokalen Rechte prüfen. „Alle erlauben“ wählen, Ausführung der Befehle abwählen und Start versuchen. Die Meldung nennt die betroffene Aufgabe. Die fehlende Berechtigung bewusst erteilen oder im Modus „Simulation“ starten. Änderungen am veröffentlichten Modell erzeugen einen Entwurf. Eine frühere Fassung über das Versionsmenü in einen Entwurf übernehmen.
5. [KI-Entwurf](clickdummy.html#de&dialog=aiNew) erzeugen. Im Editor eine Aufgabe wählen und über „Assistent“ eine Freigabe ergänzen. Vorschau annehmen oder schließen. Auch nach Übernahme lässt sich die Änderung zurücknehmen.
6. [Fehler simulieren](clickdummy.html#de&sim=1&scenario=2). Zweimal „Schritt“, dann „Wiederholen“. Der Lauf bleibt bis zum nächsten Schritt angehalten. Über das Szenariomenü zwischen Erfolg, Rückfrage, Fehler, paralleler Arbeit, belegtem Agenten, fehlender Freigabe, Wiederherstellung, Budgetgrenze und Kompensation wechseln. Ein Szenariowechsel beginnt einen neuen Test. Bei Kompensation den Lauf abbrechen und das Aufräumen bestätigen.
7. [Lauf 42](clickdummy.html#de&run=42) öffnen, [die Entscheidungsgrundlage prüfen](clickdummy.html#de&run=42&dialog=respond), eine Antwort wählen und danach „Schritt“ drücken. „Überarbeiten“ führt zurück zur Recherche. An einer Agentenaufgabe über „Session öffnen“ den simulierten Arbeitsbereich einblenden. Die [Inbox](clickdummy.html#de&dialog=inbox) führt zur gleichen Rückfrage. Zeitverlauf, Variablen, Artefakte und Bericht unter „Laufdaten“ ansehen. [Neustart](clickdummy.html#de&run=42&dialog=newrun) erzeugt eine eigene Nummer aus dem bisherigen Modellstand.
8. [Paralleles Review](clickdummy.html#de&sim=2), [Autopilot](clickdummy.html#de&edit=4), [Verlauf](clickdummy.html#de&tab=2) und [Vorlagen](clickdummy.html#de&tab=3) prüfen.

## Projekt-Skills als Workflows

Nachtrag vom 20.12.2026, nach der Freigabe: Hinter den fünf Beispielen stehen elf Skills dieses Repos aus `.claude/skills/` als Workflows, mit Schritten, Befehlen, Rollen und Teilprozessen aus ihren `SKILL.md` (gekürzt); Versionen, Läufe und Agentenzuordnung sind erfunden. Sie zeigen, was ein Projekt-Skill als Workflow ist, umgekehrt zu [Workflows als Skills](../../specs/workflows-als-skills.md). Die Reihenfolge der älteren Einträge bleibt, die Links oben gelten weiter.

| Workflow | Skill | Was er zeigt |
|---|---|---|
| [UI-Clickdummy](clickdummy.html#de&edit=5) | `ui-clickdummy` | parallele Prüfung, Abnahme mit Rücksprung, Teilprozess „Feature umsetzen“ |
| [Ticket umsetzen](clickdummy.html#de&edit=6) | `implement-ticket` | Worktree-Befehl, zwei Writer parallel, offene Befunde gehen über „Befunde beheben“ zurück ins Review |
| [Feature umsetzen](clickdummy.html#de&edit=7) | `implement-feature` | Wellen als Teilprozess, drei Reviewer parallel, [laufend als #35](clickdummy.html#de&run=35) |
| [An Autopilot übergeben](clickdummy.html#de&edit=8) | `ready-for-orchestrator` | Bestätigung mit Rücksprung, Commit, „Merge entscheiden“ |
| [Produktreview](clickdummy.html#de&edit=9) | `product-review` | drei Perspektiven, zwei Enden („Nur Bericht“) |
| [Integrationsreview](clickdummy.html#de&edit=10) | `integration-review` | nur lesend, Gegenprüfung nach der Parallelphase, [abgeschlossen als #34](clickdummy.html#de&run=34) |
| [Fundament-Review](clickdummy.html#de&edit=11) | `foundation-review` | Baseline-Befehl, Recherche neben Reviewern, Teilprozess „Plan umsetzen“ |
| [Designsystem-Audit](clickdummy.html#de&edit=12) | `design-system-audit` | Befehle der Skill-Skripte, Vergleich mit Rücksprung |
| [Live-Prüfung](clickdummy.html#de&edit=13) | `live-check` | fast nur Befehle (`npm run live`), Schleife bis behoben |
| [Feature-Discovery](clickdummy.html#de&edit=14) | `feature-discovery-research` | Empfehlung mit Go oder Parken, Teilprozess „Clickdummy“ |
| [Produkt-Intelligence](clickdummy.html#de&edit=15) | `continuous-product-intelligence` | Entwurf, Modusweiche am Anfang |
| [Von der Idee zum gemergten PR](clickdummy.html#de&edit=16) | Ablauf aus `AGENTS.md` und `docs/agents/issue-tracker.md` | Grilling, Clickdummy nur bei Oberfläche, Übergabe an den Autopilot, Bau im Worktree, Draft-PR mit CI, Review-Session, Abnahme und Merge durch dich; rotes CI und „zurückgeben“ führen zurück in den Bau |
| [PR übernehmen und weiterarbeiten](clickdummy.html#de&edit=17) | `claim-pr` | PR beanspruchen (Labels `claimed` und `owner:<login>`), Stand mit `gh pr checkout` auschecken, weiterarbeiten, pushen; fertig: freigeben und bereit zum Review; sonst Übergabenotiz, Anspruch freigeben, eine andere Person übernimmt auf ihrem Rechner |

[Review der Projekt-Skills mit Editor-Bedarf](review-projekt-skills.md) (20.12.2026, 22/40).

`testing` ist Wissen, kein Ablauf: Es steht wie die übrigen Skills in der Auswahl „Skill“ einer Aufgabe. Zum Durchspielen: [UI-Clickdummy mit Rückfrage simulieren](clickdummy.html#de&sim=5&scenario=1), an der Abnahme „Überarbeiten“ wählen, der Lauf springt zurück zu „Entwurf bauen“.

## Weitere Einstiege

[Viele Einträge](clickdummy.html#de&stress) · [Leere Bibliothek](clickdummy.html#de&empty) · [Archiv](clickdummy.html#de&archive) · [Unbekannter Agent](clickdummy.html#de&missing&edit=0) · [Listenansicht](clickdummy.html#list) · [Prototyp-Leiste](clickdummy.html#de&panel)

### Dialoge direkt prüfen

[Änderungen](clickdummy.html#de&dialog=proposal) · [Version vergleichen](clickdummy.html#de&dialog=diff) · [Agenten](clickdummy.html#de&dialog=agents) · [Aufgabentest](clickdummy.html#de&dialog=test) · [Wiederherstellung](clickdummy.html#de&run=42&dialog=respond:7) · [Abbruch](clickdummy.html#de&run=42&dialog=cancelrun) · [Bericht](clickdummy.html#de&run=42&dialog=report) · [Archiv statt Löschen](clickdummy.html#de&dialog=remove)

Direkte Einstiege erzeugen jeweils frische Beispieldaten. Breite Workflows öffnen ohne Inspektor, damit sie lesbar eingepasst sind; das Symbol rechts in der zweiten Leiste blendet ihn ein. Antworten zum Abgleich und zur Freigabe erfordern eine bewusste Auswahl. Esc schließt den Dialog. In schmalen Fenstern lässt sich der Inspektor mit dem Kreuz ausblenden.

## Grenzen der Simulation

- Projektname und Gestaltung stammen aus Minimap. Agenten, Aufgaben, Versionen, Zeiten, Verbrauch und Ergebnisse sind Beispieldaten. Die Arbeitsfläche verwendet eigenes SVG und JavaScript im Stil des bestehenden Canvas. Die Vue-Komponenten werden für den späteren Produktbau benötigt.
- Kein Zugriff auf Claude, MCP, Git, Shell oder echte Projektdateien. Ein lokaler XML-Import liest nur die gewählte Datei. Ein ausdrücklich ausgelöster Download schreibt die gewählte Beispieldatei. Speichern und Veröffentlichen erfolgen im Arbeitsspeicher.
- Die KI verwendet vordefinierte Antworten. Der Ablauf demonstriert ausgewählte Entscheidungen und parallele Aufgaben an den Beispielen. In der Simulation werden die Zweige vor der gemeinsamen Zusammenführung einzeln durchlaufen. „Parallele Arbeit“ zeigt dafür das Review-Modell. Die Simulation läuft nur während der geöffneten Ansicht. Keine allgemeine BPMN-Laufzeit, keine echte Wiederherstellung, Berechtigungsprüfung, Geheimnisverwaltung, Zeitplanung oder Git-Koordination.
- XML-Austausch umfasst einen vereinfachten Ausschnitt aus Knoten, Namen, Positionen und Sequenzflüssen. Spezifische Einstellungen, Erweiterungen und BPMN-DI werden nicht verlustfrei übertragen. Ausschließlich mit Testkopien verwenden. Paketimport und vollständiger Versionsvergleich gehören zum Produktentwurf.
- Status und Berichte dienen der Interaktionsprüfung. Sitzungen, Dateien und angrenzende Seiten zeigen nur die für den Rundgang benötigten Ausschnitte. Der Prototyp ist keine Produktionsfreigabe.

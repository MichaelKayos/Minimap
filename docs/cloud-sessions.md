# Cloud-Sitzungen in Minimap und eigene Worker

**Konzept zur Diskussion · Basis c1e410b8b5 · Codex 1**

Ein Nutzer wählt im Projekt ein Ticket aus und übergibt den Auftrag an Codex Cloud oder Claude Code im Web.
Er kann die Arbeit in der gewohnten Webapp fortsetzen und das Ergebnis in Minimap prüfen.
Ziel ist die Nutzung des bestehenden Abos. Ob das mit dem gewählten Konto, Tarif und Arbeitsbereich möglich
und für die Einbindung in Minimap zulässig ist, muss für jeden Anbieter einzeln belegt werden.
Ein Wechsel zu kostenpflichtigen API-Aufrufen oder Managed Agents gehört nicht zu diesem Auftrag.

## 1. Was der Nutzer sieht

Beim Start wählt er Anbieter, Ausführungsort und Auftrag. Die Vorschau nennt das Projekt, die vom Anbieter
unterstützte Umgebung und den Branch. Minimap weist auf lokale Änderungen hin, die im entfernten Stand fehlen.
Der Nutzer bestätigt die Übergabe. Ohne Bestätigung bleibt die Arbeit lokal.

**Vor dem Senden** warnt der Dialog, dass der Auftragstext in der Prozessliste des Rechners sichtbar sein kann.
Minimap übergibt ihn bei beiden Anbietern als Argument an die CLI. Keine Zugangsdaten oder vertraulichen Inhalte eingeben.
Die Liste der zuletzt verwendeten Ziele gilt nur im aktuellen Fenster und ist nach einem Neustart leer.

| Ort | Beispiel | Wo die Arbeit läuft |
| --- | --- | --- |
| Dieser Rechner | Native Sitzung oder Terminal | Im lokalen Arbeitsordner |
| Anbieter-Cloud | Codex Cloud oder Claude Code im Web | In der Umgebung des Anbieters |
| Eigener Worker | Linux-Rechner im Büro | Auf einem gekoppelten Rechner mit eigener Arbeitskopie |

In der Liste stehen Anbieter, Ort und Zustand als Text. Ein Klick öffnet den Auftrag beim Anbieter.
Wer eine Sitzung bereits im Browser begonnen hat, kann sie über ihre Kennung oder eine unterstützte
Webadresse zuordnen. Rückfragen landen in der Inbox, sobald der Anbieter sie verlässlich meldet.
Aktionen wie Nachfragen, Anhalten und Änderungen übernehmen erscheinen nur bei belegter Unterstützung.

## 2. Wege eines Auftrags

Das Schaubild zeigt das Ziel. Der erste Ausbau braucht weder eine dauerhafte Steuerung noch eigene Server.

```mermaid
flowchart TB
    U["Nutzer"] --> D["Minimap Desktop"]
    U --> H["Handy"]
    D --> S["Session-Kern"]
    H --> G["Gerätetor"] --> S
    T["Ticket oder Workflow"] --> O["Orchestrator"]
    S <--> O
    S <--> I["Inbox und Rückfragen"]
    O --> P["Projektfreigabe und Kontingent"]
    P --> Q["Auftragswarteschlange"]
    Q --> W["Ausführungsort wählen"]
    W --> L["Lokale CLI"]
    W --> C["Codex Cloud"]
    W --> A["Claude Code im Web"]
    W --> R["Eigener Worker"]
    C <--> CW["Codex-Webapp"]
    A <--> AW["Claude-Webapp"]
    L --> E["Ergebnis prüfen"]
    C --> E
    A --> E
    R --> E
    E --> T
    E --> S
    classDef cloud fill:#dcfce7,stroke:#15803d,color:#14532d
    classDef control fill:#dbeafe,stroke:#2563eb,color:#172554
    classDef worker fill:#f3e8ff,stroke:#9333ea,color:#581c87
    class C,A,CW,AW cloud
    class S,O,P,Q,W control
    class R worker
```

## 3. Welche Anbindung ist belegt?

Die Angaben stammen aus der Hilfe von codex-cli 0.172.0-alpha.2 und Claude Code 2.1.358.
Ein Test mit einem echten Abo steht aus. Die Versionsprüfung muss auch ältere Installationen berücksichtigen.

| Aktion | Codex Cloud (experimentell) | Claude Code im Web |
| --- | --- | --- |
| Auftrag starten | `codex cloud exec --env ENV --branch BRANCH -- AUFTRAG` | `claude --cloud AUFTRAG` |
| Bestehende Arbeit finden | `codex cloud list --json`, `codex cloud status ID` | `claude --cloud ID` oder `claude --cloud URL` |
| Ergebnis prüfen | `codex cloud diff ID` | Im Web oder über den Git-Stand |
| Änderungen übernehmen | `codex cloud apply ID` erst nach Prüfung | Git-Stand separat prüfen |
| Folgeauftrag, Ereignisse und Abbruch | Jeweils offen | Interaktive Verbindung angeboten, automatisierte Bedienung offen |

Die Angabe einer Beschreibung und das Verbinden mit einer Sitzung verwenden bei Claude denselben Schalter.
Die Oberfläche unterscheidet beide Absichten. Eine Claude-Umgebung aus `--environment` bezeichnet laut
Hilfe eine selbst gehostete Umgebung. Für das reguläre Webangebot brauchen wir diese Angabe nicht.
Die Fernbedienung eines lokal laufenden Claude-Prozesses ist ein anderer Anwendungsfall.

Quellen für die Verifikation sind die [Codex-CLI](https://developers.openai.com/codex/cli/reference/),
[Codex Cloud](https://developers.openai.com/codex/cloud/) und
[Claude Code im Web](https://code.claude.com/docs/en/claude-code-on-the-web).

## 4. Vertrag mit dem Session-Kern

[ADR 0066](adr/0066-zielbild-der-session.md), E389 und [Ticket 114](../.scratch/sessions/issues/114-cloud-sessions-als-verweis.md)
sehen einen privaten, manuell gepflegten Verweis vor. Er bleibt passiv. Aktive Verbindungen brauchen eine
eigene Entscheidung vor der Übernahme in die Zielarchitektur. Der Entwurf unterscheidet drei Stufen.

| Stufe | Verhalten |
| --- | --- |
| Verknüpft | Nur der Mensch pflegt den Verweis. Die Adresse öffnet sich auf Klick. Keine Hintergrundabfrage. |
| Beobachtet | Nach ausdrücklicher Verbindung darf der Adapter den Zustand für das gewählte Konto lesen. |
| Steuerbar | Minimap bietet einzeln belegte Aktionen wie Start, Verbinden, Senden oder Abbruch an. |

Die Minimap-Kennung bleibt stabil. Das Profil hält Projekt, Anbieter, Kontoverweis, externe Kennung,
Ausgangscommit, Ticket, letzten bestätigten Zustand und gegebenenfalls die letzte Ereignisposition.
Für einen neuen Auftrag wird vor der Übergabe eine lokale Kennung gespeichert. Fehlt die Bestätigung,
zeigt Minimap „Annahme unbekannt“ und gleicht zuerst ab. Ein Neustart darf keinen zweiten Versand auslösen.
Ein geschlossenes Fenster sagt nichts über das Ende eines Cloud-Auftrags aus. Archivieren, lokal entfernen
und beim Anbieter abbrechen bleiben getrennte Handlungen.

Der Kern entscheidet über Rechte und Aktionen. Adapter kapseln CLI-Versionen und Ausgabeformate.
Weder Browser-Cookies noch private Webendpunkte gehören zur Integration. Adressen und Notizen bleiben
außerhalb von Git, Agentenantworten und Protokollen. Der Nutzer sieht vor der Übergabe, was das Gerät verlässt.
Für lokale Projekte mit Cloud-Verbot, fehlenden Zugang oder erschöpftes Kontingent bleibt der Start gesperrt.
Ein Diff wird vor der Übernahme gegen den Ausgangsstand geprüft. Push und Veröffentlichung benötigen eine eigene Freigabe.

## 5. Langfristig verteilte Worker

Ein eigener Worker meldet beim Koppeln Betriebssystem, verfügbare Werkzeuge und zulässige Parallelität.
Er holt nur freigegebene Aufträge, erhält je Auftrag einen isolierten Worktree und meldet Zustand,
Commit, Tests und Artefakte. Ein Linux-Server kann die Koordination bei ausgeschaltetem Desktop übernehmen.
Windows und macOS ergänzen Plattformtests. Eine kurzlebige VM kann eine unabhängige Gegenprüfung ausführen.
Die Worker brauchen eigene zulässige Zugänge. Das Koppeln überträgt keine Abo-Rechte.

```mermaid
flowchart TB
    U["Product Owner"] --> M["Minimap"]
    M --> O["Orchestrator auf erreichbarem Rechner"]
    O --> Q["Abhängigkeiten und dauerhafte Warteschlange"]
    subgraph A["Anbieter-Cloud"]
      C1["Codex · Umsetzung"]
      C2["Claude · Gegenprüfung"]
    end
    subgraph B["Eigene Worker"]
      L["Linux · Unit-Tests"]
      W["Windows · Integration"]
      X["macOS · Build"]
      R["Isolierte VM · Review"]
    end
    Q --> C1
    Q --> C2
    Q --> L
    Q --> W
    Q --> X
    Q --> R
    C1 --> G["Commit und zugehörige Nachweise"]
    C2 --> G
    L --> G
    W --> G
    X --> G
    R --> G
    G --> V{"Prüfungen für genau diesen Stand bestanden?"}
    V -->|Nacharbeit| Q
    V -->|Ja| D["Lieferung zur Freigabe"]
    D --> U
    style A fill:#dcfce7,stroke:#15803d,color:#14532d
    style B fill:#f3e8ff,stroke:#9333ea,color:#581c87
    style Q fill:#dbeafe,stroke:#2563eb,color:#172554
```

Der Orchestrator vergibt einen Auftrag zeitlich befristet an genau einen Worker. Bleibt die Rückmeldung
aus, prüft er zuerst, ob der Lauf noch aktiv ist. Nachweise gelten nur für den geprüften Commit.
Bei widersprüchlichen Ergebnissen oder unklarer Annahme entscheidet der Mensch über die Inbox.
Grenzen für Kosten, Laufzeit, Parallelität und Wiederholungen verhindern endlose Nacharbeit.

## 6. Reihenfolge und Abnahme

1. **Abo nachweisen.** In einem freigegebenen Testprojekt pro Anbieter einen Auftrag auslösen,
   im richtigen Webkonto wiederfinden und Abrechnung prüfen. Bei fehlender Funktion verständlich abbrechen.
2. **Verknüpfen und starten.** Bestehenden Verweis erhalten, Auftrag mit sichtbarem Ziel übergeben,
   Websitzung wiederfinden. Keine automatische Übernahme von Änderungen.
3. **Beobachten und steuern.** Wiederanlauf nach Netzverlust und Neustart ohne Doppelversand prüfen.
   Rückfragen, Abbruch und Folgeaufträge einzeln pro Anbieter freischalten.
4. **Mobil bedienen.** Gekoppeltes Gerät über das vorhandene Tor anbinden. Rechte, verlorene Verbindung
   und konkurrierende Aktionen von Handy und Desktop testen.
5. **Eigene Worker.** Zuerst einen Linux-Worker koppeln, Auftrag isolieren, Abbruch und Ausfall testen.
   Danach weitere Plattformen und einen dauerhaft erreichbaren Koordinator ergänzen.
6. **Factory betreiben.** Tickets und Abhängigkeiten aus dem Board übernehmen. Der Kanal bleibt nutzbar,
   bis Inbox, Nacharbeit und Lieferung mit Commit die bisherige Abstimmung nachweislich abdecken.

## 7. Erster Desktop-Ausbau auf diesem Branch

Im normalen Dialog **Neue Session** öffnet **Cloud-Session** eine eigene Eingabe. Bei vorbelegten
Ticketaktionen bleibt der Start lokal. Minimap übernimmt weder den lokalen Entwurf noch Anhänge.

- **Codex Cloud** benötigt für einen neuen Auftrag die Kennung der vom Nutzer eingerichteten Codex-Umgebung,
  den bereits veröffentlichten Branch und den Auftrag. Die Kennung des Ergebnisses aus dem Terminal aufheben.
  Über denselben Dialog lassen sich mit der Auftragskennung Status oder Diff abrufen.
- **Claude Code im Web** nimmt einen neuen Auftrag entgegen. Zum Verbinden gib eine Sitzungskennung
  (`session_…` oder `cse_…`) oder die zugehörige Adresse unter `https://claude.ai/code/` ein.

Jede Aktion startet auf ausdrücklichen Wunsch ein CLI-Terminal. Ein gespeicherter Cloud-Verweis
allein startet weder einen Prozess noch eine Hintergrundabfrage.

Voraussetzung ist eine installierte CLI, deren Hilfe die Cloud-Funktion anbietet. Minimap verwendet den
geerbten Konfigurationsordner des jeweiligen CLI-Standardkontos. API-Schlüssel aus Umgebungsvariablen
werden nicht mitgegeben. Prüfe vor dem Start in der Herstelleranwendung, mit welchem Konto und Tarif
du arbeitest. Aus den Anmeldedaten ermittelt Minimap weder Tarif noch Restkontingent.

Das Öffnen des Terminals bestätigt nur den lokalen Prozessstart. Bei unklarer Übermittlung vor einem
erneuten Start die Webapp prüfen. Das Schließen des Terminals bestätigt keinen Abbruch beim Anbieter.
Eine dauerhafte Liste, automatische Aktualisierung, Handy-Steuerung und eigene Worker gehören zum weiteren Ausbau.

### Zuletzt verwendete Kennungen

Nach dem ersten Abruf von **Status** oder **Diff** steht die Codex-Auftragskennung bei beiden Aktionen
wieder im Feld. Bei **Claude verbinden** genügt auch die Sitzungsadresse. Minimap merkt sich daraus
nur die Kennung. Bei einem neuen Auftrag musst du die Kennung zunächst aus der CLI-Ausgabe übernehmen.

Das Fenster merkt sich pro Projekt und Anbieter bis zu fünf verschiedene Kennungen, sobald der lokale
Terminalstart bestätigt ist. Ein Klick auf eine Kennung füllt das Feld aus. Erst die Bestätigung im
Dialog startet die CLI. Über **Kopieren** gelangt die Kennung in die Zwischenablage. Das Kreuz entfernt
sie aus der Liste und lässt den Auftrag beim Anbieter unberührt. Beim Schließen oder Neuladen des
Fensters werden die Listen verworfen.

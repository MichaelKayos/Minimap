# Wege zwischen App, Kern und Erweiterungen

Vorschlag zum [Architekturreview](README.md) für main, [#288](https://github.com/MichaelKayos/Minimap/pull/288) und [#289](https://github.com/MichaelKayos/Minimap/pull/289). Diese Leitlinien sind noch kein angenommener ADR. Alle Namen für neu vorgeschlagene Interfaces sind Beispiele.

## Entscheidungsregel für neue Funktionen

| Wenn eine Änderung … | gehört sie … | öffentlicher Weg |
| --- | --- | --- |
| Electron, Fenster, Dateisystem oder Prozessstart benötigt | in einen Adapter, verdrahtet durch die App | ein enger Port mit Lebensdauer und geschlossenen Fehlergründen |
| die Hoheit über eine Session, Rechte, eine Revision oder die Zuordnung zum Projekt betrifft | zum zuständigen Kernmodul | validierter Befehl oder lesende Abfrage |
| einem Nutzer eine Ansicht, einen Befehl oder einen Workflow-Baustein anbietet | in das zuständige Produktmodul mit Plugin-Beschreiber | deklarierter Beitrag, typisierter Aufruf oder registrierte Fähigkeit |
| von mehreren austauschbaren Anbietern erbracht werden kann | in die vertragsgebende Domäne und einen Adapter je Anbieter | Fähigkeit mit Eingabe, Ausgabe, Auswahlregel und Fehlersemantik |
| eine bereits geschehene Änderung verteilt | zum Eigentümer des Ereignisses | Ereigniskatalog, Filter, Cursor und expliziter Geltungsbereich |
| vor einem Schritt widersprechen oder eine Eingabe einschränken soll | in einen ausdrücklich deklarierten Workflow-Eingriff | abgewartete Entscheidung mit Frist und Journal |
| Personen, Agenten und Erweiterungen dieselbe Aktion anbietet | in genau einen fachlichen Handler | Studio, Erweiterungs-Host, CLI und MCP adaptieren denselben Vertrag |

**Konkretes Beispiel.** „Ziel zuordnen“ ist eine fachliche Entscheidung des Studios. Das Studio lädt die zur Umgebung passende, geprüfte Regel. Der Graph erklärt diese Fassung. Der Befehl zum Aktivieren prüft Berechtigung und Ausgangsrevision im zuständigen Modul. Nach der Änderung erzeugt der Eigentümer ein Ereignis. Projektkarte und Inspektor aktualisieren ihre Ansicht. Die Wiedergabe einer Spur darf die Regel weder aktivieren noch einen echten Workflow starten.

```mermaid
flowchart TB
    UI[Studio und Projektkarte] --> Router
    Agent[CLI und MCP] --> Router
    User[Nutzererweiterung] --> Host[Erweiterungs-Host]
    Host --> Router[Vertrag und Prüfung des Aufrufers]
    Router --> Domain[Fachmodul im Kern]
    Domain --> Select[Anbieter je Umgebung und Instanz]
    Select --> Builtin[Kern-Plugin]
    Select --> Proxy[Host-Adapter]
    Proxy --> Host
    Domain --> Journal[Prüfpunkt und Ereignis]
    Journal --> Read[Lesesicht und Wiedergabe]
    Read --> UI
    App[App-Zusammenbau] -. verdrahtet .-> Router
    App -. verdrahtet .-> Domain
    App -. verwaltet .-> Host
```

Die Pfeile zeigen Aufrufe und Datenfluss. Ein Rückweg im Diagramm erlaubt keinen Rückimport. Ein Fachmodul kennt seinen Port, nicht den Adapter oder die App. Der Zusammenbau kennt die konkrete Implementation und übergibt nur die vom jeweiligen Modul benötigten Operationen.

## Vier Interfaces mit klarer Zuständigkeit

### 1 · Registrieren und aktivieren

Ein Beschreiber verbindet die eindeutige ID, den Vertrag, `uses`, Beiträge, Fähigkeiten, Ereignisse und Eingriffe. Die Daten lassen sich ohne Aktivierung anzeigen. #289 prüft die Vollständigkeit über IDs. Diesen Mechanismus für Git und weitere Teile aus #288 übernehmen. Keine zweite Liste für ECS.

- **Registriert** bedeutet, dass Name und Schema bekannt sind. **Bereit** bedeutet, dass die Abhängigkeiten und das Vertrauen für diese Umgebung vorliegen. **Aktiv** heißt, dass die Instanz ihren Start abgeschlossen hat. Die Anzeige nennt Ausfälle und fehlende Abhängigkeiten als Wörter.
- Für `switch: 'fixed'` aus #288 und `defaultSwitch` aus #289 eine gemeinsame validierte Regel verwenden. Eine feste Erweiterung hat keinen Nutzerschalter, eine umschaltbare eine Vorgabe. Ein widersprüchlicher Beschreiber ist ungültig.
- Beim ersten Aufruf eine laufende Aktivierung teilen. Eingriffe sind ein eigener Aktivierungsgrund. Eine deklarierte erforderliche Prüfung ist bereits vor der ersten Aktivierung bekannt. Ein neu startender Host darf nicht wie eine leere Liste von Prüfungen wirken.
- Ein Scope besitzt jeden Handler, Timer und Hintergrundauftrag. Der Rückweg beim fehlgeschlagenen Start ist derselbe wie beim Abschalten. Späte Ergebnisse müssen zur noch aktuellen Instanz gehören.

### 2 · Abhängigkeiten und Fähigkeiten auswählen

Die App erstellt einmal die tatsächlichen Adapter. Ein kleiner Satz expliziter Fabriken projiziert daraus die erlaubten Ports. Das vermeidet die globale Weitergabe von `RouteDependencies`. Das bestehende `CoreContext` aus [#289](https://github.com/MichaelKayos/Minimap/blob/c7474ec88823467d11b70cda32883de41a8f67bf/src/main/ipc/plugins/core-context.ts#L1) kann bestehen bleiben, wenn `core` zur Laufzeit nur die bewusst ausgewählten Eigenschaften besitzt. Kein `as Pick<...>` als Ersatz für die Auswahl. Das bisherige Lint-Limit für interne Zugriffe bleibt ergänzend bestehen.

Ein Beispiel für den Zuschnitt, in dem die vorhandenen Typen des jeweiligen Moduls zu verwenden sind:

```ts
type Instance = Readonly<{
  plugin: PluginId
  environment: EnvironmentId
  generation: number
}>

type Resolution<T> =
  | { provider: Instance; implementation: T }
  | { reason: 'unavailable' | 'disabled' | 'not-trusted' }

interface Providers {
  resolve<N extends CapabilityName>(
    name: N,
    context: InvocationContext
  ): Resolution<ImplementationOf<N>>
}
```

Die konkrete Identität stammt aus der Verbindung. Ein Nutzerprofil kann eine projektübergreifend installierte Erweiterung enthalten. Der Zugriff auf Projektdaten wird trotzdem für das konkrete Ziel geprüft. Die Auswahl ermittelt zuerst zulässige Instanzen der Umgebung und danach die Rangfolge. Fenster, Hauptprozess und Anzeige „steht zurück“ lesen dieselbe Entscheidung. Bei möglicher bereits erfolgter Zustellung keinen zweiten Anbieter aufrufen. Das in #289 bereits vorgesehene Ergebnis `uncertain` erhalten.

**Wann welcher Weg?** Eine feste interne Abhängigkeit benutzt `uses`. Ein variabler Anbieter benutzt die Fähigkeitsauswahl. Ein öffentlicher Befehl benutzt den geprüften Katalog. Für einen reinen Hinweis genügt ein Abo. Ein Zugriff auf die Implementierungsdatei eines anderen Plugins ist keiner dieser Wege.

### 3 · Ereignisse zustellen

Die bestehende Hülle mit ID, Zeit, Name und Nutzlast bleibt Ausgangspunkt. Für projektbezogene Ereignisse braucht die interne Zustellung zusätzlich eine vom Kern bestätigte Herkunft. Eine globale Tatsache und ein Ereignis unbekannter Herkunft sind verschiedene Fälle. Nur explizit globale Tatsachen dürfen mehrere Umgebungen betreffen. Alte Journalzeilen ohne bestimmbare Herkunft dürfen keine projektbezogene Wirkung auslösen.

Live-Zustellung und Nachlesen verwenden denselben Ablauf:

1. Zuständigkeit, Vertrauen und aktive Instanz für die Zielumgebung prüfen. Bei Laufereignissen die Zuordnung aus dem fachlichen Schema oder Laufjournal beziehen.
2. Den Filter `where` aus #288 pro Anmeldung anwenden. Bei der Übernahme in die verzögerte Aktivierung aus #289 muss der dritte Parameter von `on` erhalten bleiben.
3. Ereignisse in Eingangsfolge je Cursor verarbeiten. Mehrere Filter dürfen dieselbe Ereignis-ID nicht mehrfach als neue Tatsache behandeln. Mehrere absichtlich registrierte Handler erhalten sie jeweils genau einmal.
4. Eine abgemeldete Registrierung erhält auch keine gepufferten Einträge mehr. Bei einer Lücke mit `more` weiterlesen oder die Fortsetzung festhalten. Bei `expired` den Stand abgleichen und eine nicht rekonstruierbare Lücke anzeigen.
5. Die Simulation nutzt eine isolierte Spur. Nur der reale, autorisierte Ausführungspfad darf Außenwirkungen auslösen.

### 4 · Rechte, Fehler und Isolation

Das Wort „isoliert“ hat hier drei verschiedene Bedeutungen.

| Ebene | Bestehende Garantie und Grenze | Empfehlung |
| --- | --- | --- |
| Modul | Ordnerregeln, Typen und Tests begrenzen direkte Kopplung. Das gemeinsame Objekt in M2 bleibt zur Laufzeit größer. | Erlaubte Ports aktiv auswählen und unerlaubte Schlüssel im Test ausschließen. |
| Betrieb | Der gemeinsame Host trennt Nutzer-Hauptteile vom Hauptprozess. Sein Ausfall betrifft mehrere Erweiterungen. | Verpflichtungen über den Neustart halten. Den betroffenen Bereich und das Ergebnis jedes offenen Aufrufs protokollieren. |
| Vertrauen | [ADR 0021](https://github.com/MichaelKayos/Minimap/blob/1d784d2ecd18f7654c0748d70cfdf367f115c303/docs/adr/0021-eine-plugin-api-fuer-kern-und-nutzer.md#L6) erlaubt vertrauenswürdigem Nutzercode Node im Host und eigenen Code im Fenster. Das ist keine harte Isolation zwischen fremden Erweiterungen. | Fremde Pakete im Studio zunächst nur als validierte Daten mit bekannten Operationen interpretieren. Ausführbarer Fremdcode erfordert eine gesonderte Produkt- und Vertrauensentscheidung. |

**Zwei bewusste Entscheidungen vor der Öffnung für fremde Pakete.** ADR 0021 stellt einen Store zurück. Die ECS-Tickets 43–46 müssen mit dieser Vorgabe abgestimmt werden. [ADR 0033](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/docs/adr/0033-ereignisse-gehoeren-ihrer-erweiterung.md#L37) erlaubt Eingriffe bei vorhandenem Workflow-Leserecht. Für ein rein lesendes Prüfpaket empfiehlt sich ein eigenes Recht zum Eingreifen. Das ändert die bisherige Entscheidung und muss ausdrücklich beschlossen werden. Eine Projektion mit ausschließlich lesenden Operationen ist bis dahin der kleinere, klar abgrenzbare Einstieg.

## Gemeinsame Integration

Die [verknüpften Tickets und ihre Reihenfolge](../../specs/plugin-app-core.md) konkretisieren diesen Schnitt. Der [aktuelle Studio-Plan](../../../studio-ecs/specs/autopilot.md) enthält die Abhängigkeiten.

| Reihenfolge | Verantwortlicher Ort | Nachweis vor dem nächsten Schritt |
| --- | --- | --- |
| 1 · Bestand sichern | main und beide PR-Branches | M1 bleibt grün. Die Vergleichsproben reproduzieren die Befunde. Die neuen Fälle werden in die jeweiligen Unit-Tests übertragen. |
| 2 · Ereignisse und Prüfungen korrigieren | #288, besonders `extension-host/events`, `workflows/triggers`, `intercept` | A1–A7 bestehen. Zusätzlich zwei gleichzeitig geöffnete Ordner und ein absichtlich abgeschaltetes Plugin prüfen. |
| 3 · Aktivierung und Anbieter korrigieren | #289, besonders `activation`, `host-capabilities` und App-Verdrahtung | B1–B3 bestehen. Eine fehlgeschlagene Aktivierung lässt weder Blockade noch alte Handler zurück. |
| 4 · Vertrag und Lebenszyklus zusammenführen | Gemeinsamer Testbranch auf aktuellem main mit korrigiertem #288, dann #289 darauf aktualisieren | Beschreiber, generierte Typen, API, Host-Aufrufe und Renderer verwenden dieselben IDs. Git ist fest. Eine bei Bedarf gestartete Erweiterung erhält ihren ersten gefilterten Aufruf genau einmal. |
| 5 · App verschlanken | App, Router, Plugin-Starter | Eine zusätzliche Beispielerweiterung mit eigener Ansicht und einer vorhandenen Fähigkeit benötigt keine Änderung in `compose.ts` oder `routes/all.ts`. Interne Ports werden nur an ihre Eigentümer übergeben. |
| 6 · Studio anschließen | [Studio-Plan in #292](https://github.com/MichaelKayos/Minimap/blob/0749a0e1e6a94c20dd7acf58abff6177aa2c44f8/.scratch/studio-ecs/specs/autopilot.md) | 05, 07 und 18 erst nach fachlichem Abgleich der Ereignis- und Watcher-Verträge freigeben. 34 und 42 brauchen die Anbieterprobe mit zwei Umgebungen. Die lokale Simulation 08 bleibt unabhängig. |

### Drei gemeinsame Abnahmeszenarien

- **Projektwechsel mit schreibendem Anbieter.** A und B haben eine gleichnamige Erweiterung. Während B einen Auftrag bearbeitet, wird A geschlossen. B behält Anbieter, Daten und Rangfolge. Nach einem Verbindungsverlust entscheidet der bekannte Zustellstand über die Wiederholung.
- **Start bei Bedarf mit erforderlicher Prüfung.** Ein Workflow startet, bevor der zuständige Handler aktiviert ist. Die Prüfung wartet auf genau eine Aktivierung. Bei einem Ausfall steht der Lauf sichtbar still. Eine Fortsetzung oder ein bewusstes Überspringen wird protokolliert.
- **Neustart mit Rückstand.** Ein Projekt öffnet mit zwei Seiten Journal. Während des Lesens trifft ein neues Ereignis ein, ein anderer Handler meldet sich ab. Die Live- und Journalwege liefern dieselben berechtigten Ereignisse in derselben Reihenfolge. Das Diagramm zeigt die Spur ohne eine zweite Wirkung.

Der Abschluss braucht eine gemeinsame Typprüfung, die Importregeln des Projekts, die vorhandenen Vertragstests sowie den Durchlauf in der App. Die isolierten Proben im Review belegen diese gemeinsame Freigabe noch nicht.

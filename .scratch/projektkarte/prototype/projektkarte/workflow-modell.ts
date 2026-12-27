import tickets from './workflow-tickets.json'
import { source } from './studio-modell'

export const skillSource = 'https://github.com/MichaelKayos/Minimap/blob/0facb268154e83d73b793fa8881676b2f4f317d9/'
export const allTickets = tickets
export type WorkflowTicket = (typeof tickets)[number]
export const numberOf = (id: number) => String(id).padStart(2, '0')

// Fachlicher Vorschlag. Das erste Ziel ist die betrachtete Entität, danach folgen Komponenten und System.
const mapping: Record<number, [string, string, string]> = {
  1: ['Prozessdefinition', 'Knoten, Kanten, Bahnen, Revision', 'Modell ändern'],
  2: ['Zeichenfläche', 'Ausschnitt, Auswahl, Zoom', 'Canvas bedienen'],
  3: ['Projektdatei', 'Pfad, Dateistand, Fremdänderung', 'Projektstand sichern'],
  4: ['BPMN-Dokument', 'XML, Diagrammlayout, Elementtyp', 'BPMN austauschen'],
  5: ['Aufgabe', 'Variablen, Schema, Prüfproblem', 'Modell validieren'],
  6: ['Arbeitsbereich', 'Ansicht, Umgebung, Auswahl', 'Workflows öffnen'],
  7: ['Fassung', 'Definitionsstand, Freigabe, Archiv', 'Version veröffentlichen'],
  8: ['Prozessknoten', 'Position, Typ, Sequenzfluss', 'Diagramm bearbeiten'],
  9: ['Lauf', 'Aktive Zweige, Entscheidung, Folgeauftrag', 'Gateway auswerten'],
  10: ['Bibliothekseintrag', 'Vorlage, Entwurf, Fassung', 'Definition verwalten'],
  11: ['Startformular', 'Typ, Vorgabe, Pflichtfeld', 'Eingaben binden'],
  12: ['Prüfpunkt', 'Revision, Laufzustand, offene Wirkung', 'Lauf wiederherstellen'],
  13: ['Testlauf', 'Haltepunkt, Testwerte, Schritt', 'Ablauf simulieren'],
  14: ['Freigabe', 'Recht, Kostenlimit, Geheimnisverweis', 'Zugriff prüfen'],
  15: ['Workflow-Paket', 'Manifest, Abhängigkeit, Dokumentation', 'Paket übertragen'],
  16: ['Lauf', 'Fortschritt, Steuerbefehl, Ergebnis', 'Lauf überwachen'],
  17: ['Rückfrage', 'Anweisung, Sessionziel, Antwort', 'Bestätigung einholen'],
  18: ['Dienstaufgabe', 'Aktion, Zeitlimit, Gegenaktion', 'Dienst ausführen'],
  19: ['Arbeitskopie', 'Branch, Worktree, Änderung', 'Git-Änderung integrieren'],
  20: ['Auslöser', 'Ereignis, Zeitplan, Wartebedingung', 'Lauf starten oder fortsetzen'],
  21: ['Agentenauftrag', 'Profil, Inbox, Verfügbarkeit', 'Arbeit zuweisen'],
  22: ['Änderungsvorschlag', 'Kontext, Annahmen, Unterschied', 'Entwurf prüfen'],
  23: ['Veröffentlichung', 'Ziel, Nutzdaten, Freigabe', 'Extern übergeben'],
  24: ['Autopilot-Auftrag', 'Ticket, Übernahme, Prüfstatus', 'Ticket umsetzen'],
  25: ['Werkzeugaufruf', 'Operation, Aufrufer, Rechte', 'Workflow über MCP bedienen'],
  26: ['Teamauftrag', 'Zuständigkeit, Anspruch, Übergabe', 'Übernahme koordinieren'],
  29: ['Skill', 'Workflow-ID, Version, Referenzen', 'Skill erzeugen'],
  30: ['Skill-Entwurf', 'Inhalt, Prüfregeln, Befund', 'Skill validieren'],
  31: ['Skill-Ordner', 'Pfad, Marker, Vergleichsstand', 'Nach Bestätigung schreiben'],
  32: ['Bibliothekseintrag', 'Fassung, Zielordner, Vorschau', 'Als Skill speichern'],
  33: ['Laufmeldung', 'Schritt, Ergebnis, Verbindung', 'An Minimap berichten'],
  34: ['Projektvorlage', 'Startdaten, Schritte, Vorgaben', 'Projekt aufsetzen'],
  35: ['Anleitung', 'Geltungsbereich, Zusage, Einschränkung', 'Skill dokumentieren'],
  36: ['Prüffall', 'Szenario, Erwartung, Beobachtung', 'Skill bewerten'],
  37: ['Schrittliste', 'Einpassung, Beschriftung, Auswahl', 'Schritte auffinden'],
  38: ['Aufruf', 'Ziel, Fassung, Parameter', 'Teilprozess oder Skill aufrufen'],
  39: ['Aufgabeninstanz', 'Listenelement, Parallelität, Ergebnis', 'Liste abarbeiten'],
  40: ['Menschliche Aufgabe', 'Verantwortung, Antworttyp, Ausgänge', 'Entscheidung einholen'],
  41: ['Backlog-Eingabe', 'Ticket, Feature, Datentyp', 'Projektkontext zuordnen'],
  42: ['Kindlauf', 'Elternlauf, Steuerung, Ergebnis', 'Lauffamilie überwachen'],
  43: ['Schleife', 'Bedingung, Durchlauf, Höchstzahl', 'Wiederholung begrenzen'],
  44: ['Übergang', 'Ergebnis, Ausdruck, Endzustand', 'Ausgang wählen'],
  45: ['Befehl', 'Argumente, Rechteprofil, Rückgabewert', 'Befehl prüfen und ausführen'],
  46: ['Bahn', 'Rolle, Agent, Modell', 'Aufgaben zuordnen'],
  47: ['Skill-Bezug', 'Quelle, Richtung, Verwendungsstelle', 'Verweise auflösen'],
  48: ['Version', 'Autor, Notiz, Unterschied', 'Fassungen vergleichen'],
  49: ['Sammlung', 'Quelle, Suchbegriff, Sortierung', 'Bibliothek filtern'],
  50: ['Diagramm', 'Zoom, Ausschnitt, Fokus', 'Im Ablauf navigieren'],
  51: ['Variante', 'Basis, Entwurfsstatus, Änderung', 'Variante abzweigen'],
  52: ['Operation', 'Basisrevision, Änderung, Konflikt', 'Vorschlag anwenden'],
  53: ['Diagrammansicht', 'Modellstand, Ausschnitt, Ausgabeformat', 'Vorschau rendern'],
  54: ['Agentenoperation', 'Katalog, Zugriffsrecht, Ergebnis', 'Agentenzugriff vermitteln'],
  55: ['Entwurfsauftrag', 'Auswahl, Anweisung, Vorschau', 'Mit Agent entwerfen'],
  56: ['Entwurfs-Skill', 'Anleitung, Beispiele, Werkzeuge', 'Externen Agenten anleiten'],
  57: ['Entwurfssitzung', 'Variante, Vorschlag, Rücknahme', 'Änderung erproben'],
  58: ['MCP-Verbindung', 'Transport, Client, Berechtigung', 'CLI mit Agent verbinden']
}
export function parts(id: number) {
  const [entity, component, system] = mapping[id]!
  return { entity, component, system }
}

// Gruppierung nach zusammenhängender Funktion. Verweise auf Code und Test betreffen den Bereich.
export function workflowAreas(en: boolean) {
  const area = (title: string, english: string, ids: number[], file: string, test: string, example: string) => ({
    title: en ? english : title,
    ids,
    file,
    test,
    example,
    base: ids[0] === 29 ? skillSource : source
  })
  return [
    area('Bibliothek', 'Library', [10, 6, 34, 49], 'main/workflows/library.ts', 'main/workflows/library.test.ts', ''),
    area(
      'BPMN-Editor',
      'BPMN editor',
      [1, 2, 8, 37, 50, 51, 52, 53],
      'shared/workflows/edit.ts',
      'shared/workflows/edit.test.ts',
      'edit=0'
    ),
    area(
      'Agentenentwurf',
      'Agent design',
      [22, 25, 54, 55, 56, 57, 58],
      'shared/workflows/assistant.ts',
      'shared/workflows/assistant.test.ts',
      'dialog=aiNew'
    ),
    area(
      'Freigabe',
      'Publication',
      [5, 7, 48],
      'shared/workflows/validation.ts',
      'shared/workflows/validation.test.ts',
      'dialog=publish'
    ),
    area(
      'Skills',
      'Skills',
      [29, 30, 31, 32, 33, 35, 36, 47],
      'shared/workflows/skill/check.ts',
      'shared/workflows/skill/check.test.ts',
      'edit=16'
    ),
    area(
      'Start & Ereignisse',
      'Start & events',
      [20, 11, 41],
      'shared/workflows/triggers.ts',
      'main/workflows/triggers/triggers.test.ts',
      'dialog=start'
    ),
    area(
      'Aufgaben & Rechte',
      'Tasks & rights',
      [14, 17, 18, 19, 21, 23, 26, 40, 45, 46],
      'shared/workflows/effects.ts',
      'main/workflows/policy/effects.test.ts',
      'run=42&dialog=respond'
    ),
    area(
      'Ablaufsteuerung',
      'Routing',
      [9, 24, 38, 39, 43, 44],
      'shared/workflows/engine/routing.ts',
      'shared/workflows/engine/routing.test.ts',
      'sim=2'
    ),
    area(
      'Lauf & Journal',
      'Runs & journal',
      [16, 12, 13, 42],
      'shared/workflows/journal.ts',
      'main/workflows/runs/journal.test.ts',
      'run=42'
    ),
    area(
      'Dateien & Export',
      'Files & export',
      [15, 3, 4],
      'shared/workflows/portable.ts',
      'main/workflows/packages.test.ts',
      'tab=2'
    )
  ]
}
export const examples: Record<number, string> = {
  2: 'edit=0',
  8: 'edit=0',
  11: 'edit=0&node=1',
  13: 'sim=1&scenario=2',
  17: 'run=42&dialog=respond',
  18: 'sim=1&scenario=8',
  19: 'edit=6',
  24: 'edit=4',
  34: 'tab=3',
  38: 'edit=7',
  39: 'sim=2',
  40: 'run=42&dialog=respond',
  42: 'run=35',
  43: 'edit=13',
  45: 'edit=6',
  46: 'edit=9',
  49: 'list',
  55: 'dialog=aiNew'
}

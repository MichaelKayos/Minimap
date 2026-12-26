# Clickdummy: Abzweigen als Kern der Handyseite

`npm run clickdummy -- remote-control/gabeln`; als eine Datei: `npm run clickdummy:build -- remote-control/gabeln`.

Durchklicken: Unten eine Idee schreiben und senden. Im Chat schreiben und „Abzweigen“ neben „Senden“ wählen: Die
Nachricht beginnt einen eigenen Chat, der alte bleibt. Oben rechts die Mindmap öffnen, „Zusammenführen“, Zweige
antippen, Konzept beginnen, die Frage beantworten, den Draft-PR anlegen.

Zustände: `#liste`, `#chat`, `#zweig`, `#lauf`, `#frueher`, `#frage`, `#karte`, `#auswahl`, `#konzept`, `#entwurf`,
`#muendung`. Dazu `&last` (23 Chats in einem Baum) und `&leer`.

Festgelegt vom Nutzer am 26.12.2026:

- Der Hauptchat ist kein Sonderfall mehr; jede Idee hat ihren eigenen Gesprächsbaum.
- Die Mindmap entsteht aus den Abzweigungen, ohne Agentenlauf.
- Aus ausgewählten Zweigen entsteht das Konzept und daraus der Draft-PR.

Ebenfalls bestätigt: Abzweigen ab einer früheren Antwort; eine Zeile je Gesprächsbaum in der Liste; eine
offene Frage aus einem Zweig wandert ins Konzept.

Echt sind Kopf, Composer, Nachrichten, Fragekarte, Entwurf und Farben der App. Erfunden sind Gespräche und Antworten.
Backlog, Einstellungen, Anhänge und die Projektwahl tun hier nichts.

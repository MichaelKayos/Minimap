# 71: Der mitgelieferte Agent antwortet im Composer

**What to build:** Der mitgelieferte Agent als Daten im Paket der App mit Laufzeit (`tick`, Journal, Ausführer) antwortet im Composer, ohne Big-Brain aus Vorlagen und mit Big-Brain über einen Gedanken auf einem Anbieter, und liest dafür `view.show` über die Agenten-API.

**Type:** task

**Blocked by:** 69, 70, agenten-zugriff/05, agenten-zugriff/07, agenten-zugriff/14, agenten-zugriff/15

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Module `src/shared/agents/` (rein) und `src/main/agents/` mit Grenzen in fallow und ESLint; kein anderer Bereich importiert sie.
  - Prüfung: standard · `npm run quality:change` ohne neuen Befund · manual
- [ ] Ein Agent aus Projektdateien bleibt untätig, bis der Nutzer ihn auf diesem Rechner aktiviert; ein geänderter Baum fragt erneut (Z5). Der mitgelieferte Agent ist ab Werk aktiv.
  - Prüfung: critical · Test: geklonter Ordner mit Agent startet keinen Gedanken, Bestätigung des Nutzers · manual
- [ ] Ohne Big-Brain antwortet der Agent mit der Ansicht und dem Angebot, ein Big-Brain zu verbinden; kein Modellaufruf.
  - Prüfung: standard · Fall unter `fixtures/agents/` und Komponententest · manual
- [ ] Mit Big-Brain startet eine Nachricht genau einen Gedanken in der Session des Chats mit `MINIMAP_AGENT_TOKEN`; eine zweite Nachricht während des Gedankens wird vorgemerkt, nicht zugestellt.
  - Prüfung: standard · Test mit Fake-Anbieter · manual
- [ ] Journal des Agenten; Neustart der App spielt nach, ohne Gedanken oder Antworten zu wiederholen.
  - Prüfung: standard · Test mit Abbruch vor und nach dem Versand · manual
- [ ] Agenten-Verwaltung zeigt den Agenten mit Status als Wort und „Warum?“ zum letzten Beschluss.
  - Prüfung: review · Live-Prüfung in der App · manual
- [ ] Texte nur aus dem i18n-Katalog; kein erklärender Hinweistext.
  - Prüfung: standard · Lint ohne Befund · manual

## Comments

**2026-12-24, Plan Zielarchitektur:** Dieses Ticket entstand vor den Entscheidungen E27, E34, E36, E89 und E102 des Plans [Zielarchitektur](../../architecture/specs/zielarchitektur.md) (Schritt 6, Teil 2). Vor dem Bau gilt: Die Kennung des mitgelieferten Agenten ist `assistant` (76), die Aktivierung baut 77, und seine Läufe hängt 78 an Harness und Session-Register. „Ab Werk aktiv“ im zweiten Kriterium bleibt für den mitgelieferten Agenten.

**2026-12-24, nach dem Spike (70):** Es gelten E152 und E154 des Plans. Der Baum wird je Takt von oben ausgewertet, ein Knoten findet die Quittung seiner Wirkung (kein Zeiger); eine fertige Antwort wird zugestellt, bevor ein neuer Gedanke startet; fällt das Big-Brain aus, antwortet der Agent aus einer Vorlage mit dem Grund; `fact` hat eine Verneinung und bindet seinen Gegenstand; der erste Schnitt hat sieben Knoten (`selector`, `sequence`, `fact`, `reply`, `read`, `think`, `wait`). Der Ordner des Agenten folgt E154 (`profile.md`, `tree.json`). Probe als Vorlage: [`tick.ts`](../research/spike-70/tick.ts). Dieses Ticket legt fest und beschreibt im Doc-Kommentar, was der Spike offen ließ und der erste Schnitt braucht: Die Laufzeit prüft die Aktivierung vor dem Takt (`tick` bleibt rein), `running` gilt je Session des Agenten (E41), und nach einer fehlgeschlagenen Zustellung bleibt die Nachricht unbeantwortet und der Status nennt den Grund ([Lücken 7, 14, 15](../research/spike-70/ergebnis.md)).

**2026-12-25, gebaut (Schreiber):**

- Festgelegt, was der Spike offen ließ: Die Laufzeit prüft die Aktivierung vor dem Takt (`src/main/agents/runtime.ts`), `running` gilt je Chat (`world.ts`), eine nicht zugestellte Antwort lässt die Nachricht unbeantwortet, hält die nächste nicht auf, und der Status nennt den Grund.
- Der Schlüssel einer Wirkung ist zugleich ihre `effectId` (`<Knoten>:<Nachricht>`). Eine Zeile des Journals ist ein ganzer Takt; eine zweite (`sent`) steht vor dem Versand. Begonnene Gedanken gelten nach einem Neustart als unterbrochen, nur beschlossene holt die Laufzeit nach.
- Der Name der Journaldatei hängt an einem Geheimnis des Rechners: Ein mit dem Projekt verteiltes Journal wird nie gelesen (Z5).
- Der Agent liest nur Nachrichten mit der Quittung dieses Rechners (`verified`), nicht jede Datei, die den Menschen als Absender nennt.
- „Big-Brain verbunden“ heißt: Claude ist im Standardkonto des Ordners angemeldet und in der Umgebung erlaubt. Der Plan legt das nicht fest; Frage an den Nutzer im Bericht.
- Nicht gebaut: der Ast „Mensch schreibt: warten“; die Inbox meldet kein Tippen.
- Offen bis agenten-zugriff/22: `view.show` über das Tor (`AgentOperations`, `operations` in `src/main/app/minimap-agents-parts.ts`). Bis dahin antwortet der Agent ohne Ansicht.
- Offen: Live-Prüfung in der App.

**2026-12-25, REL-4 und REL-7 behoben (Schreiber):**

- Unter der eigenen Nachricht steht der Stand des mitgelieferten Agenten mit den Wörtern der Zustellung („in Arbeit“ mit „Stoppen“, „wartet“, „gescheitert“ mit Grund, „abgebrochen“); ruht der Agent, „angehalten“ mit Grund. Quelle ist `AgentOverview.work`, aus ihr zählt auch „Offene Aufträge“ im Profil.
- „Stoppen“ (`minimap-agents.stop`) bricht nur den Gedanken zu dieser Nachricht ab. Der Agent antwortet dann „Kein Ergebnis: Abgebrochen.“, die nächste wartende Nachricht kommt an die Reihe, und sein Status nennt keinen Ausfall.
- Offen: Live-Prüfung in der App.

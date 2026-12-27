/**
 * Die Rückfall-Vorgaben der Rollenwahl (erweiterungen/26, Offen 1): „Neue Session“ und das native Team bieten sie an,
 * wenn keine Erweiterung `agent-directory` anbietet. Ohne Texte; die stehen im Katalog des Kerns (`agentDefaults`).
 * Die Inbox liest dieselben Vorgaben von hier (`../agent-inbox/profile-presets.ts`).
 */
export const CORE_DEFAULT_AGENTS = ['chiefOfStaff', 'orchestrator'] as const

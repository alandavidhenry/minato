// The brief for drafting a risk assessment with AI. Safe to import in client
// code, unlike risk-assessment-draft.ts.
export interface DraftBrief {
  activity: string
  location: string
  peopleAtRisk: string
  equipment: string
  knownHazards: string
}

export const BRIEF_LIMITS: Readonly<Record<keyof DraftBrief, number>> = {
  activity: 300,
  location: 200,
  peopleAtRisk: 300,
  equipment: 1000,
  knownHazards: 2000
}

// What the second AI model found when it checked a draft. Safe in client code.
export interface DraftConcern {
  /** The hazard it is about, or null for the whole draft */
  hazard: string | null
  problem: string
}

export interface DraftReview {
  /** Hazards the draft had missed, which the check added to it */
  addedHazards: string[]
  concerns: DraftConcern[]
}

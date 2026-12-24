import { describe, expect, it } from 'vitest'

import type { RiskHazard } from '@/types/risk-assessment'
import type { ParsedRiskAssessment } from '@/types/risk-assessment-import'

import {
  buildImportCandidates,
  extractControlSuggestions,
  importKey,
  selectLatestRevisions,
  splitControls
} from '../plan-import'
import { EMPTY_SANITISE_CONFIG } from '../sanitise'

function hazard(
  hazardText: string,
  existingControls: string,
  furtherActions = ''
): RiskHazard {
  return {
    id: 'h1',
    hazard: hazardText,
    personsAtRisk: 'Operators',
    existingControls,
    furtherActions
  }
}

function parsed(
  fileName: string,
  overrides: Partial<ParsedRiskAssessment> = {}
): ParsedRiskAssessment {
  const match = /^(RA\d+)\.(\d+) - (.+)\.docx$/.exec(fileName)
  return {
    fileName,
    reference: match?.[1] ?? '',
    revision: Number(match?.[2] ?? 0),
    title: match?.[3] ?? fileName,
    content: {
      reference: match?.[1] ?? '',
      processOrActivity: match?.[3] ?? '',
      notices: [],
      hazards: [hazard('Fire', 'Extinguishers next to the machine.')]
    },
    dropped: {
      reference: null,
      location: null,
      assessedBy: null,
      clientDetails: [],
      dates: [],
      ratingCount: 0,
      signatureRowCount: 0
    },
    warnings: [],
    ...overrides
  }
}

describe('importKey', () => {
  it('combines the reference with a short hash of the title', () => {
    expect(importKey('RA045', 'Forklift Trucks (GEN)')).toMatch(
      /^RA045-[0-9a-f]{8}$/
    )
  })

  it('ignores case, spacing and punctuation in the title', () => {
    expect(importKey('RA045', 'Forklift  Trucks (GEN)')).toBe(
      importKey('RA045', 'forklift trucks - gen')
    )
  })

  it('differs between variants of the same reference', () => {
    expect(importKey('RA045', 'Forklift Trucks (GEN)')).not.toBe(
      importKey('RA045', 'Forklift Trucks (AG)')
    )
  })
})

describe('selectLatestRevisions', () => {
  it('keeps the highest revision of each reference and title', () => {
    const old = parsed('RA073.05 - Offices (GEN).docx')
    const latest = parsed('RA073.06 - Offices (GEN).docx')
    const variant = parsed('RA073.04 - Offices (AG).docx')

    const result = selectLatestRevisions([old, latest, variant])

    expect(result.latest).toEqual([latest, variant])
    expect(result.superseded).toEqual([old])
  })
})

describe('buildImportCandidates', () => {
  it('sanitises each file and keys it', () => {
    const file = parsed('RA098.06 - Loading Lorries (Bimson).docx')
    const { candidates } = buildImportCandidates([file], {
      ...EMPTY_SANITISE_CONFIG,
      clientTerms: { Bimson: '' }
    })

    expect(candidates).toEqual([
      expect.objectContaining({
        importKey: importKey('RA098', 'Loading Lorries (Bimson)'),
        fileName: file.fileName,
        title: 'Loading Lorries',
        needsReview: false
      })
    ])
  })

  it('leaves out excluded files and lists them', () => {
    const file = parsed('RA225.03 - Mocketts Farm Cottages.docx')
    const result = buildImportCandidates([file], {
      ...EMPTY_SANITISE_CONFIG,
      exclude: [file.fileName]
    })

    expect(result.candidates).toEqual([])
    expect(result.excluded).toEqual([file.fileName])
  })

  it('lists files the parser could not read as unsupported', () => {
    const file = parsed('RA999.01 - Odd.docx', { content: null })

    expect(
      buildImportCandidates([file], EMPTY_SANITISE_CONFIG).unsupported
    ).toEqual([file])
  })

  it('marks files with flags or review warnings as needing review', () => {
    const base = parsed('RA001.01 - Yard.docx')
    const flagged = parsed('RA001.01 - Yard.docx', {
      dropped: { ...base.dropped, location: 'Ulting' },
      content: { ...base.content!, notices: ['Ulting car park'] }
    })
    const warned = parsed('RA002.01 - Tyres.docx', {
      warnings: [{ code: 'tabular-content' }]
    })
    const merged = parsed('RA003.01 - Baler.docx', {
      warnings: [{ code: 'hazard-continuation' }]
    })

    const { candidates } = buildImportCandidates(
      [flagged, warned, merged],
      EMPTY_SANITISE_CONFIG
    )

    expect(candidates.map((c) => c.needsReview)).toEqual([true, true, false])
  })

  it('reports titles that are the same after sanitising', () => {
    const a = parsed('RA098.06 - Loading Lorries (Bimson).docx')
    const b = parsed('RA099.01 - Loading Lorries.docx')
    const result = buildImportCandidates([a, b], {
      ...EMPTY_SANITISE_CONFIG,
      clientTerms: { Bimson: '' }
    })

    expect(result.duplicateTitles).toEqual([
      { title: 'Loading Lorries', fileNames: [a.fileName, b.fileName] }
    ])
    expect(result.candidates.map((c) => c.title)).toEqual([
      'Loading Lorries 1',
      'Loading Lorries 2'
    ])
  })
})

describe('splitControls', () => {
  it('splits lines and sentences and drops filler', () => {
    expect(
      splitControls(
        'Guards fitted. Interlocks tested weekly.\nNo further actions required.\nNone\nOK.'
      )
    ).toEqual(['Guards fitted.', 'Interlocks tested weekly.'])
  })
})

describe('extractControlSuggestions', () => {
  const current = [
    parsed('RA066.03 - Baler.docx', {
      content: {
        reference: 'RA066',
        processOrActivity: 'Baler',
        notices: [],
        hazards: [
          hazard(
            'Fire',
            'Extinguishers next to the machine. Machine cleaned down daily.'
          )
        ]
      }
    })
  ]

  function archived(controls: string, hazardText = 'Fire') {
    return parsed('RA066.02 - Baler.docx', {
      content: {
        reference: 'RA066',
        processOrActivity: 'Baler',
        notices: [],
        hazards: [hazard(hazardText, controls)]
      }
    })
  }

  it('keeps only controls that are not already in current assessments', () => {
    const result = extractControlSuggestions(
      [
        archived(
          'Extinguishers next to the machine. Fire blanket kept in the office.'
        )
      ],
      current,
      EMPTY_SANITISE_CONFIG
    )

    expect(result.suggestions).toEqual([
      {
        hazard: 'Fire',
        control: 'Fire blanket kept in the office.',
        source: 'RA066.02 - Baler.docx'
      }
    ])
  })

  it('treats near-identical wording for the same hazard as a duplicate', () => {
    const result = extractControlSuggestions(
      [archived('Machine to be cleaned down daily.')],
      current,
      EMPTY_SANITISE_CONFIG
    )

    expect(result.suggestions).toEqual([])
  })

  it('deduplicates suggestions found in several archive files', () => {
    const result = extractControlSuggestions(
      [
        archived('Fire blanket kept in the office.'),
        archived('Fire blanket kept in the office!')
      ],
      current,
      EMPTY_SANITISE_CONFIG
    )

    expect(result.suggestions).toHaveLength(1)
  })

  it('removes personal details from suggestions and keeps the rest', () => {
    const result = extractControlSuggestions(
      [
        archived(
          'Bimson drivers to wear hi-vis at all times. Call 01768 123456 for keys.'
        )
      ],
      current,
      { ...EMPTY_SANITISE_CONFIG, clientTerms: { Bimson: 'All' } }
    )

    expect(result.suggestions.map((s) => s.control)).toEqual([
      'All drivers to wear hi-vis at all times.',
      'Call for keys.'
    ])
    expect(result.flaggedCount).toBe(0)
  })

  it('skips files the parser could not read', () => {
    const result = extractControlSuggestions(
      [parsed('RA001.01 - Odd.docx', { content: null })],
      current,
      EMPTY_SANITISE_CONFIG
    )

    expect(result.suggestions).toEqual([])
  })
})

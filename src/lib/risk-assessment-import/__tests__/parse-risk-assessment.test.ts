import { describe, expect, it } from 'vitest'

import type { DocxBlock, DocxCell } from '@/types/risk-assessment-import'

import { parseFileName, parseRiskAssessment } from '../parse-risk-assessment'

// Builds a row from [text, span] pairs (span defaults to 1), placing each
// cell on the grid after the previous one.
function row(
  ...cells: (string | [string, number] | [string, number, DocxCell['vMerge']])[]
): DocxCell[] {
  let gridStart = 0
  return cells.map((c) => {
    const [text, gridSpan, vMerge] = typeof c === 'string' ? [c, 1, null] : c
    const cell: DocxCell = {
      text,
      gridStart,
      gridSpan,
      vMerge: vMerge ?? null
    }
    gridStart += gridSpan
    return cell
  })
}

// Grid: hazard 1, persons 2, rating 1, existing 2, further 2, residual 1 = 9
const TITLE = row(['RISK ASSESSMENT', 9])
const HEADER_ROWS = [
  row(
    ['Location:', 2],
    ['On Site', 3],
    ['Reference Number:', 2],
    ['RA066.02', 2]
  ),
  row(
    ['Assessment of Process / Risk:', 2, 'restart'],
    ['Paper Waste Baler & Shredder', 3, 'restart'],
    ['Date of Assessment / Last Review:', 2],
    ['29/09/2021', 2]
  ),
  row(
    ['', 2, 'continue'],
    ['', 3, 'continue'],
    ['Maximum Review Period:', 2],
    ['2 Years', 2]
  ),
  row(
    ['', 2, 'continue'],
    ['', 3, 'continue'],
    ['Assessed By:', 2],
    ['AW Safety Management', 2]
  ),
  row([
    'Any queries arising from this risk assessment shall be addressed immediately with Line Management',
    9
  ])
]
const HAZARD_HEADER = row(
  ['HAZARDS', 1, 'restart'],
  ['THOSE AT RISK', 2],
  'RISK RATING SCORE',
  ['EXISTING CONTROLS', 2],
  ['FURTHER ACTIONS TO CONTROL', 2],
  'RESIDUAL RISK RATING SCORE'
)
const SUB_HEADER = row(
  ['', 1, 'continue'],
  ['Persons at risk from identified hazards', 2],
  'Use matrix',
  ['Existing controls & where information can be found', 2],
  ['Additional controls identified to reduce risk to lowest level', 2],
  'Use matrix'
)

function hazardRow(
  hazard: string,
  persons: string,
  existing: string,
  further: string
): DocxCell[] {
  return row(hazard, [persons, 2], 'H', [existing, 2], [further, 2], 'L')
}

function document(...bodyRows: DocxCell[][]): DocxBlock[] {
  return [
    {
      kind: 'table',
      rows: [TITLE, ...HEADER_ROWS, HAZARD_HEADER, SUB_HEADER, ...bodyRows]
    }
  ]
}

const FILE = 'RA066.02 - Paper Waste Baler & Shredder.docx'

describe('parseFileName', () => {
  it('splits reference, revision and title', () => {
    expect(parseFileName(FILE)).toEqual({
      reference: 'RA066',
      revision: 2,
      title: 'Paper Waste Baler & Shredder'
    })
  })

  it('accepts a lettered reference and an en dash', () => {
    expect(parseFileName('RA123A.10 – Tyres (GEN).docx')).toEqual({
      reference: 'RA123A',
      revision: 10,
      title: 'Tyres (GEN)'
    })
  })

  it('returns null for other names', () => {
    expect(parseFileName('~$066.02 - Paper.docx')).toBeNull()
    expect(parseFileName('Notes.docx')).toBeNull()
  })
})

describe('parseRiskAssessment', () => {
  it('parses the standard layout into library content', () => {
    const result = parseRiskAssessment(
      FILE,
      document(
        hazardRow(
          'Drawing in to baler',
          'Operators',
          'Guards fitted.',
          'Test interlocks.'
        ),
        hazardRow('Fire', 'Anyone in building', 'Extinguishers.', 'None.')
      )
    )

    expect(result.reference).toBe('RA066')
    expect(result.revision).toBe(2)
    expect(result.title).toBe('Paper Waste Baler & Shredder')
    expect(result.content).toEqual({
      reference: 'RA066',
      processOrActivity: 'Paper Waste Baler & Shredder',
      notices: [
        'Any queries arising from this risk assessment shall be addressed immediately with Line Management'
      ],
      notes: '',
      reviewPeriodMonths: 24,
      signatureBlocks: [{ role: null }],
      hazards: [
        {
          id: 'h1',
          hazard: 'Drawing in to baler',
          personsAtRisk: 'Operators',
          existingControls: 'Guards fitted.',
          furtherActions: 'Test interlocks.'
        },
        {
          id: 'h2',
          hazard: 'Fire',
          personsAtRisk: 'Anyone in building',
          existingControls: 'Extinguishers.',
          furtherActions: 'None.'
        }
      ]
    })
    expect(result.warnings).toEqual([])
  })

  it('records the values it drops: location, assessor, dates and ratings', () => {
    const result = parseRiskAssessment(
      FILE,
      document(hazardRow('Fire', 'Anyone', 'Extinguishers.', 'None.'))
    )

    expect(result.dropped).toEqual({
      reference: 'RA066.02',
      location: 'On Site',
      assessedBy: 'AW Safety Management',
      clientDetails: [],
      dates: ['29/09/2021'],
      ratingCount: 2,
      signatureRowCount: 0
    })
    expect(result.content?.hazards[0]).not.toHaveProperty('initialRating')
  })

  it('puts a cell merged across both control columns into existing controls', () => {
    const merged = row(
      'Forklift trucks',
      ['Drivers', 2],
      'H',
      ['See RA045 Forklift Trucks', 4],
      'M'
    )
    const result = parseRiskAssessment(FILE, document(merged))

    expect(result.content?.hazards[0]).toMatchObject({
      hazard: 'Forklift trucks',
      personsAtRisk: 'Drivers',
      existingControls: 'See RA045 Forklift Trucks',
      furtherActions: ''
    })
  })

  it('puts a cell spanning everything after the hazard into existing controls', () => {
    const result = parseRiskAssessment(
      FILE,
      document(row('Blade changing', ['See RA109 for blade changing', 8]))
    )

    expect(result.content?.hazards[0]).toMatchObject({
      hazard: 'Blade changing',
      personsAtRisk: '',
      existingControls: 'See RA109 for blade changing'
    })
  })

  it('turns full-width rows into notices', () => {
    const result = parseRiskAssessment(
      FILE,
      document(
        hazardRow('Fire', 'Anyone', 'Extinguishers.', 'None.'),
        row(['See also RA010 Compressed Air Equipment', 9])
      )
    )

    expect(result.content?.notices).toContain(
      'See also RA010 Compressed Air Equipment'
    )
    expect(result.warnings).toEqual([])
  })

  it('warns when a notice sits between hazards', () => {
    const result = parseRiskAssessment(
      FILE,
      document(
        hazardRow('Fire', 'Anyone', 'Extinguishers.', 'None.'),
        row(['Safe stop: apply the handbrake', 9]),
        hazardRow('Noise', 'Operators', 'Ear defenders.', 'None.')
      )
    )

    expect(result.content?.notices).toContain('Safe stop: apply the handbrake')
    expect(result.content?.hazards).toHaveLength(2)
    expect(result.warnings).toContainEqual({
      code: 'notice-between-hazards',
      detail: 'Safe stop: apply the handbrake'
    })
  })

  it('splits a wide two-cell row into two notices', () => {
    const result = parseRiskAssessment(
      FILE,
      document(
        row(['Safe Stop: apply the handbrake', 6], ['Always use Safe Stop', 3])
      )
    )

    expect(result.content?.notices).toEqual(
      expect.arrayContaining([
        'Safe Stop: apply the handbrake',
        'Always use Safe Stop'
      ])
    )
  })

  it('drops signature rows and counts them', () => {
    const result = parseRiskAssessment(
      FILE,
      document(
        hazardRow('Fire', 'Anyone', 'Extinguishers.', 'None.'),
        row(['Print Name:', 3], ['', 2], ['Print Name:', 2], ['', 2]),
        row(['Signed (Mentor):', 3], ['', 2], ['Date:', 2], ['', 2]),
        row(['By signing above, I confirm I have read this', 9])
      )
    )

    expect(result.dropped.signatureRowCount).toBe(3)
    expect(result.content?.notices).toHaveLength(1)
  })

  it('puts single lines above the first hazard in notes, not notices', () => {
    const result = parseRiskAssessment(
      FILE,
      document(
        row(['Young people need a mentor', 9]),
        row(['See also H&S Management System 03.038', 9]),
        hazardRow('Fire', 'Anyone', 'Extinguishers.', 'None.')
      )
    )

    expect(result.content?.notes).toBe(
      'Young people need a mentor\nSee also H&S Management System 03.038'
    )
    expect(result.content?.notices).not.toContain('Young people need a mentor')
  })

  it('keeps a line between hazards as a notice, not a note', () => {
    const result = parseRiskAssessment(
      FILE,
      document(
        hazardRow('Fire', 'Anyone', 'Extinguishers.', 'None.'),
        row(['Safe stop: apply the handbrake', 9]),
        hazardRow('Noise', 'Operators', 'Ear defenders.', 'None.')
      )
    )

    expect(result.content?.notes).toBe('')
    expect(result.content?.notices).toContain('Safe stop: apply the handbrake')
  })

  it('reads one or two signature blocks and their roles from the footer', () => {
    const result = parseRiskAssessment(
      FILE,
      document(
        hazardRow('Fire', 'Anyone', 'Extinguishers.', 'None.'),
        row(['Print Name:', 3], ['', 2], ['Print Name:', 2], ['', 2]),
        row(
          ['Signed\n(Young / Work Experience Person)', 3],
          ['', 2],
          ['Signed\n(Mentor / Manager', 2],
          ['', 2]
        ),
        row(['Date:', 3], ['', 2], ['Date:', 2], ['', 2])
      )
    )

    expect(result.content?.signatureBlocks).toEqual([
      { role: 'Young / Work Experience Person' },
      { role: 'Mentor / Manager' }
    ])
    expect(result.dropped.signatureRowCount).toBe(3)
    expect(result.warnings).toEqual([])
  })

  it('keeps two signature blocks and warns when there are more', () => {
    const result = parseRiskAssessment(
      FILE,
      document(
        hazardRow('Fire', 'Anyone', 'Extinguishers.', 'None.'),
        row(['Signed (A)', 3], ['Signed (B)', 3], ['Signed (C)', 3])
      )
    )

    expect(result.content?.signatureBlocks).toHaveLength(2)
    expect(result.warnings).toContainEqual({
      code: 'signature-blocks-unsupported'
    })
  })

  it('reads the Maximum Review Period and warns when it cannot be read', () => {
    const result = parseRiskAssessment(FILE, [
      {
        kind: 'table',
        rows: [
          TITLE,
          row(['Maximum Review Period:', 2], ['Sometimes', 2]),
          HAZARD_HEADER,
          SUB_HEADER,
          hazardRow('Fire', 'Anyone', 'Extinguishers.', 'None.')
        ]
      }
    ])

    expect(result.content?.reviewPeriodMonths).toBeNull()
    expect(result.dropped.dates).toEqual([])
    expect(result.warnings).toContainEqual({
      code: 'review-period-unparsed',
      detail: 'Sometimes'
    })
  })

  it('reads the review period from the first line of its cell and keeps the rest as a note', () => {
    const result = parseRiskAssessment(FILE, [
      {
        kind: 'table',
        rows: [
          TITLE,
          row(
            ['Maximum Review Period:', 2],
            ['2 Years\n(Employees consulted monthly)', 2]
          ),
          HAZARD_HEADER,
          SUB_HEADER,
          hazardRow('Fire', 'Anyone', 'Extinguishers.', 'None.')
        ]
      }
    ])

    expect(result.content?.reviewPeriodMonths).toBe(24)
    expect(result.content?.notes).toBe('(Employees consulted monthly)')
    expect(result.warnings).toEqual([])
  })

  it('leaves off the sign-off line and counts it with the signature rows', () => {
    const result = parseRiskAssessment(
      FILE,
      document(
        hazardRow('Fire', 'Anyone', 'Extinguishers.', 'None.'),
        row([
          'This Risk Assessment is to be signed / dated by the worker and the Manager',
          9
        ])
      )
    )

    expect(result.content?.notices).toEqual([
      'Any queries arising from this risk assessment shall be addressed immediately with Line Management'
    ])
    expect(result.dropped.signatureRowCount).toBe(1)
  })

  it('keeps tabular rows as notices and flags them for review', () => {
    const result = parseRiskAssessment(
      FILE,
      document(
        row(['Tool Type', 3], ['Exposure Points / Hour', 4], ['Duration', 2]),
        row(['Angle Grinder', 3], ['173', 4], ['00:10', 2])
      )
    )

    expect(result.content?.notices).toContain('Angle Grinder | 173 | 00:10')
    expect(result.warnings).toContainEqual({ code: 'tabular-content' })
  })

  it('appends a vertically merged continuation row to the previous hazard', () => {
    const continuation = row(
      ['', 1, 'continue'],
      ['', 2],
      '',
      ['Second control.', 2],
      ['Second action.', 2],
      ''
    )
    const result = parseRiskAssessment(
      FILE,
      document(
        hazardRow('Fire', 'Anyone', 'First control.', 'First action.'),
        continuation
      )
    )

    expect(result.content?.hazards).toEqual([
      expect.objectContaining({
        existingControls: 'First control.\nSecond control.',
        furtherActions: 'First action.\nSecond action.'
      })
    ])
  })

  it('appends a row with no hazard name to the previous hazard and warns', () => {
    const result = parseRiskAssessment(
      FILE,
      document(
        hazardRow('Fire', 'Anyone', 'First control.', ''),
        hazardRow('', '', 'More controls.', '')
      )
    )

    expect(result.content?.hazards).toHaveLength(1)
    expect(result.content?.hazards[0].existingControls).toBe(
      'First control.\nMore controls.'
    )
    expect(result.warnings).toContainEqual({ code: 'hazard-continuation' })
  })

  it('skips empty rows', () => {
    const result = parseRiskAssessment(
      FILE,
      document(
        hazardRow('Fire', 'Anyone', 'Extinguishers.', 'None.'),
        row('', ['', 2], '', ['', 2], ['', 2], '')
      )
    )

    expect(result.content?.hazards).toHaveLength(1)
  })

  it('maps columns by header label, not position', () => {
    // A five-column header with no persons-at-risk column
    const header = row(
      'HAZARD',
      ['RISK RATING', 2],
      ['EXISTING CONTROLS', 2],
      ['FURTHER ACTIONS', 2],
      'RESIDUAL RISK'
    )
    const result = parseRiskAssessment(FILE, [
      {
        kind: 'table',
        rows: [
          TITLE,
          ...HEADER_ROWS,
          header,
          row(
            'Information',
            ['M', 2],
            ['Owner briefs staff.', 2],
            ['Refresh training.', 2],
            'L'
          )
        ]
      }
    ])

    expect(result.content?.hazards[0]).toEqual({
      id: 'h1',
      hazard: 'Information',
      personsAtRisk: '',
      existingControls: 'Owner briefs staff.',
      furtherActions: 'Refresh training.'
    })
  })

  it('falls back to the file title when the process cell is empty', () => {
    const blocks = document(hazardRow('Fire', 'Anyone', 'X.', 'Y.'))
    const table = blocks[0]
    if (table.kind !== 'table') throw new Error('fixture')
    table.rows[2] = row(
      ['Assessment of Process / Risk:', 2],
      ['', 3],
      ['Date of Assessment / Last Review:', 2],
      ['29/09/2021', 2]
    )

    expect(parseRiskAssessment(FILE, blocks).content?.processOrActivity).toBe(
      'Paper Waste Baler & Shredder'
    )
  })

  it('accepts a hazard header that names an area rather than hazards', () => {
    const blocks = document(hazardRow('Reception', 'Visitors', 'Matting.', ''))
    const table = blocks[0]
    if (table.kind !== 'table') throw new Error('fixture')
    const header = table.rows.find((r) => r[0].text === 'HAZARDS') as DocxCell[]
    header[0] = { ...header[0], text: 'AREA WITH KNOWN HAZARDS' }

    expect(parseRiskAssessment(FILE, blocks).content?.hazards[0].hazard).toBe(
      'Reception'
    )
  })

  it('records client, company, site and department values as client details', () => {
    const blocks = document(hazardRow('Fire', 'Anyone', 'X.', 'Y.'))
    const table = blocks[0]
    if (table.kind !== 'table') throw new Error('fixture')
    table.rows.splice(
      1,
      0,
      row(['Client:', 2], ['Acme Haulage', 3], ['Site:', 2], ['Penrith', 2]),
      row(['Relevant Department:', 2], ['Transport', 7])
    )
    const result = parseRiskAssessment(FILE, blocks)

    expect(result.dropped.clientDetails).toEqual([
      'Acme Haulage',
      'Penrith',
      'Transport'
    ])
    expect(result.warnings).toEqual([])
    expect(result.content?.notices).not.toContain('Acme Haulage')
  })

  it('reads a work activity label as the process', () => {
    const blocks = document(hazardRow('Fire', 'Anyone', 'X.', 'Y.'))
    const table = blocks[0]
    if (table.kind !== 'table') throw new Error('fixture')
    table.rows[2] = row(['Work Activity:', 2], ['Landscaping', 7])

    expect(parseRiskAssessment(FILE, blocks).content?.processOrActivity).toBe(
      'Landscaping'
    )
  })

  it('uses a persons-at-risk header value for hazards without one', () => {
    const blocks = document(
      hazardRow('Fire', '', 'X.', 'Y.'),
      hazardRow('Noise', 'Operators', 'Z.', '')
    )
    const table = blocks[0]
    if (table.kind !== 'table') throw new Error('fixture')
    table.rows.splice(1, 0, row(['Persons at Risk:', 2], ['Farm workers', 7]))
    const hazards = parseRiskAssessment(FILE, blocks).content?.hazards

    expect(hazards?.map((h) => h.personsAtRisk)).toEqual([
      'Farm workers',
      'Operators'
    ])
  })

  it('warns about unknown header labels', () => {
    const blocks = document(hazardRow('Fire', 'Anyone', 'X.', 'Y.'))
    const table = blocks[0]
    if (table.kind !== 'table') throw new Error('fixture')
    table.rows.splice(1, 0, row(['Issue Number:', 2], ['4', 7]))

    expect(parseRiskAssessment(FILE, blocks).warnings).toContainEqual({
      code: 'unknown-header-label',
      detail: 'Issue Number:'
    })
  })

  it('keeps text outside the table as notices and warns', () => {
    const blocks: DocxBlock[] = [
      ...document(hazardRow('Fire', 'Anyone', 'X.', 'Y.')),
      { kind: 'paragraph', text: 'NOTES: hydraulic hoses' }
    ]
    const result = parseRiskAssessment(FILE, blocks)

    expect(result.content?.notices).toContain('NOTES: hydraulic hoses')
    expect(result.warnings).toContainEqual({ code: 'text-outside-table' })
  })

  it('keeps the text of extra tables as notices and warns', () => {
    const blocks: DocxBlock[] = [
      ...document(hazardRow('Fire', 'Anyone', 'X.', 'Y.')),
      { kind: 'table', rows: [row('Check in', 'Every 2 hours')] }
    ]
    const result = parseRiskAssessment(FILE, blocks)

    expect(result.content?.notices).toContain('Check in | Every 2 hours')
    expect(result.warnings).toContainEqual({ code: 'extra-tables' })
  })

  it('warns when there are no hazards', () => {
    const result = parseRiskAssessment(FILE, document())

    expect(result.content?.hazards).toEqual([])
    expect(result.warnings).toContainEqual({ code: 'no-hazards' })
  })

  it('reports an unsupported layout when there is no hazard header', () => {
    const result = parseRiskAssessment(FILE, [
      { kind: 'table', rows: [row('Substance', 'Route of exposure')] }
    ])

    expect(result.content).toBeNull()
    expect(result.warnings).toEqual([{ code: 'unsupported-layout' }])
  })

  it('reports an unsupported layout when there is no table', () => {
    const result = parseRiskAssessment(FILE, [
      { kind: 'paragraph', text: 'Lone working check-in process' }
    ])

    expect(result.content).toBeNull()
  })

  it('reports an unsupported layout for an unrecognised file name', () => {
    const result = parseRiskAssessment('Notes.docx', document())

    expect(result.reference).toBe('')
    expect(result.content).toBeNull()
    expect(result.warnings).toEqual([
      { code: 'unsupported-layout', detail: 'file name' }
    ])
  })
})

describe('parseRiskAssessment: hazard category (COSHH) layout', () => {
  const COSHH_FILE = 'RA200.03 - Hazard Category Assessment (Explosive).docx'
  const blocks: DocxBlock[] = [
    {
      kind: 'table',
      rows: [
        row([
          'Control of Substances Hazardous to Health Assessment (COSHH)',
          4
        ]),
        row('Hazard Category', ['Explosive', 3]),
        row('Assessed By', 'AW Safety Management', 'Reference Number', [
          'RA200.03',
          2
        ]),
        row('Last Review Date', '17/09/2021', 'Maximum Review Period', [
          '2 Years',
          2
        ]),
        row('Persons at Risk', ['Employees using the product', 4]),
        row(['Any queries go to Line Management', 5]),
        row(['Hazard Control', 5]),
        row(['The below are general control measures.', 5]),
        row(
          ['Administrative Controls', 2],
          ['Route of Exposure - Inhalation', 3]
        ),
        row(['Trained persons only', 2], ['Ensure ventilation', 3]),
        row(
          ['Route of Exposure - Ingestion', 2],
          ['Route of Exposure - Absorption', 3]
        ),
        row(['No eating or drinking', 2], ['Wear gloves', 3]),
        row(['General Procedures & Control Measures', 5]),
        row(['Keep away from heat', 5]),
        row(['Personal Protective Equipment', 5]),
        row(['PPE is a last resort', 5]),
        row(['First Aid Arrangements', 5]),
        row(['The following are general arrangements.', 5]),
        row('Eye Contact', ['Rinse with water', 4]),
        row(['Important Information for Management & Employees', 5]),
        row(['Check the MSDS for each product.', 5])
      ]
    }
  ]

  it('maps exposure routes and general controls to hazards', () => {
    const result = parseRiskAssessment(COSHH_FILE, blocks)

    expect(result.content?.processOrActivity).toBe(
      'Hazardous substances: Explosive'
    )
    expect(result.content?.hazards).toEqual([
      {
        id: 'h1',
        hazard: 'Use, handling and storage of explosive substances',
        personsAtRisk: 'Employees using the product',
        existingControls:
          'Administrative controls:\nTrained persons only\nGeneral procedures and control measures:\nKeep away from heat\nPersonal protective equipment:\nPPE is a last resort',
        furtherActions: ''
      },
      {
        id: 'h2',
        hazard: 'Exposure by inhalation',
        personsAtRisk: 'Employees using the product',
        existingControls: 'Ensure ventilation',
        furtherActions: ''
      },
      {
        id: 'h3',
        hazard: 'Exposure by ingestion',
        personsAtRisk: 'Employees using the product',
        existingControls: 'No eating or drinking',
        furtherActions: ''
      },
      {
        id: 'h4',
        hazard: 'Exposure by absorption',
        personsAtRisk: 'Employees using the product',
        existingControls: 'Wear gloves',
        furtherActions: ''
      }
    ])
  })

  it('keeps the introduction, first aid and important information as notices', () => {
    expect(parseRiskAssessment(COSHH_FILE, blocks).content?.notices).toEqual([
      'Any queries go to Line Management',
      'The below are general control measures.',
      'First aid: The following are general arrangements.',
      'First aid, eye contact: Rinse with water',
      'Check the MSDS for each product.'
    ])
  })

  it('drops the assessor and dates and flags the file for review', () => {
    const result = parseRiskAssessment(COSHH_FILE, blocks)

    expect(result.dropped).toMatchObject({
      assessedBy: 'AW Safety Management',
      dates: ['17/09/2021']
    })
    expect(result.content?.reviewPeriodMonths).toBe(24)
    expect(result.warnings).toEqual([{ code: 'hazard-category-layout' }])
  })
})

// src/lib/pdf/risk-assessment-pdf.tsx
// Printable risk assessment (plan 1.4). Landscape A4. The header block and the
// table headings repeat on every page. Only the Total risk cell is coloured by
// band. Matches the read view (risk-assessment-view.tsx), with no signature
// footer (electronic signing comes later).
// Server-side only, used in API routes via renderToBuffer.
import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer
} from '@react-pdf/renderer'

import {
  ratingDisplay,
  reviewDueDate,
  headerFields
} from '@/lib/risk-assessment-view'
import { DEFAULT_RISK_MATRIX } from '@/lib/risk-matrix'
import type {
  RiskAssessmentContent,
  RiskBandId,
  RiskHazard,
  RiskRating
} from '@/types/risk-assessment'

// React-PDF cannot read oklch, so these are the light-mode --risk-* tokens
// from globals.css converted to hex. Update them if the tokens change.
const BAND_FILL: Record<RiskBandId, string> = {
  acceptable: '#45cd8e',
  adequate: '#dadc67',
  tolerable: '#f2af48',
  unacceptable: '#fa8880'
}

const INK = '#111827'
const MUTED = '#6B7280'
const RULE = '#D1D5DB'

const styles = StyleSheet.create({
  page: {
    fontFamily: 'Helvetica',
    fontSize: 9,
    color: INK,
    paddingTop: 28,
    paddingBottom: 40,
    paddingHorizontal: 32
  },
  headerBlock: {
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: RULE
  },
  title: {
    fontSize: 14,
    fontFamily: 'Helvetica-Bold',
    marginBottom: 6
  },
  banner: {
    fontSize: 8,
    color: MUTED,
    marginBottom: 6
  },
  fieldGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap'
  },
  field: {
    width: '33.33%',
    paddingRight: 8,
    marginBottom: 5
  },
  fieldLabel: {
    fontSize: 7,
    color: MUTED,
    marginBottom: 1
  },
  fieldValue: {
    fontSize: 9
  },
  block: {
    marginBottom: 8,
    padding: 6,
    borderWidth: 1,
    borderColor: RULE
  },
  blockLabel: {
    fontSize: 7,
    color: MUTED,
    marginBottom: 2
  },
  table: {
    borderWidth: 1,
    borderColor: RULE
  },
  row: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: RULE
  },
  headRow: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6'
  },
  cell: {
    padding: 4,
    fontSize: 8
  },
  headCell: {
    padding: 4,
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    color: '#374151'
  },
  centre: {
    textAlign: 'center'
  },
  totalCell: {
    padding: 4,
    fontSize: 8,
    textAlign: 'center',
    justifyContent: 'center'
  },
  bold: {
    fontFamily: 'Helvetica-Bold'
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3
  },
  legendChip: {
    width: 90,
    padding: 3,
    fontSize: 7,
    marginRight: 6
  },
  footer: {
    position: 'absolute',
    bottom: 18,
    left: 32,
    right: 32,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 7,
    color: MUTED
  }
})

// Column widths as percentages of the table width. Each rating is
// Likelihood, Severity and Total risk.
const COL = {
  hazard: '17%',
  persons: '10%',
  likelihood: '5%',
  severity: '5%',
  total: '8%',
  controls: '18%',
  further: '19%'
} as const

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue}>{value || ' '}</Text>
    </View>
  )
}

/** Likelihood, Severity and Total risk for one rating, as cells */
function RatingCells({ rating }: { rating: RiskRating | null | undefined }) {
  const display = ratingDisplay(rating)
  return (
    <>
      <Text style={[styles.cell, styles.centre, { width: COL.likelihood }]}>
        {rating ? String(rating.likelihood) : ''}
      </Text>
      <Text style={[styles.cell, styles.centre, { width: COL.severity }]}>
        {rating ? String(rating.severity) : ''}
      </Text>
      {display.kind === 'rated' ? (
        <View
          style={[
            styles.totalCell,
            {
              width: COL.total,
              backgroundColor: BAND_FILL[display.band.id]
            }
          ]}
        >
          <Text style={styles.bold}>{String(display.score)}</Text>
          <Text>{display.band.label}</Text>
        </View>
      ) : (
        <Text style={[styles.totalCell, { width: COL.total }]}>Unrated</Text>
      )}
    </>
  )
}

function HazardRow({ hazard }: { hazard: RiskHazard }) {
  return (
    <View style={styles.row} wrap={false}>
      <Text style={[styles.cell, styles.bold, { width: COL.hazard }]}>
        {hazard.hazard}
      </Text>
      <Text style={[styles.cell, { width: COL.persons }]}>
        {hazard.personsAtRisk}
      </Text>
      <RatingCells rating={hazard.initialRating} />
      <Text style={[styles.cell, { width: COL.controls }]}>
        {hazard.existingControls}
      </Text>
      <RatingCells rating={hazard.residualRating} />
      <Text style={[styles.cell, { width: COL.further }]}>
        {hazard.furtherActions}
      </Text>
    </View>
  )
}

/** Table headings, repeated on every page */
function TableHeading() {
  return (
    <View style={styles.headRow} fixed>
      <Text style={[styles.headCell, { width: COL.hazard }]}>
        Hazard and how harm can occur
      </Text>
      <Text style={[styles.headCell, { width: COL.persons }]}>
        Those at risk
      </Text>
      <Text style={[styles.headCell, styles.centre, { width: COL.likelihood }]}>
        L
      </Text>
      <Text style={[styles.headCell, styles.centre, { width: COL.severity }]}>
        S
      </Text>
      <Text style={[styles.headCell, styles.centre, { width: COL.total }]}>
        Initial total risk
      </Text>
      <Text style={[styles.headCell, { width: COL.controls }]}>
        Risk control measures
      </Text>
      <Text style={[styles.headCell, styles.centre, { width: COL.likelihood }]}>
        L
      </Text>
      <Text style={[styles.headCell, styles.centre, { width: COL.severity }]}>
        S
      </Text>
      <Text style={[styles.headCell, styles.centre, { width: COL.total }]}>
        Residual total risk
      </Text>
      <Text style={[styles.headCell, { width: COL.further }]}>
        Further actions to control (optional)
      </Text>
    </View>
  )
}

function MatrixKey() {
  return (
    <View wrap={false} style={{ marginTop: 10 }}>
      <Text style={[styles.blockLabel, styles.bold]}>Total risk bands</Text>
      {DEFAULT_RISK_MATRIX.bands.map((band) => (
        <View key={band.id} style={styles.legendRow}>
          <Text
            style={[styles.legendChip, { backgroundColor: BAND_FILL[band.id] }]}
          >
            {band.label} {band.minScore}–{band.maxScore}
          </Text>
          <Text style={{ color: MUTED }}>{band.action}</Text>
        </View>
      ))}
    </View>
  )
}

export interface RiskAssessmentPDFProps {
  content: RiskAssessmentContent
  /** Template version, shown in the footer when given */
  version?: number | null
  /** The next review date, if a review has moved it */
  reviewDueAt?: Date | string | null
}

/** The assessment's pages, also appended to a signed completion record */
export function RiskAssessmentPages({
  content,
  version,
  reviewDueAt,
  signed = false
}: RiskAssessmentPDFProps & { signed?: boolean }) {
  const fields = headerFields(content, reviewDueAt)
  const reference = content.reference ?? ''
  const nextReview = fields.find((f) => f.label === 'Next review date')?.value
  const isLibrary = !content.assessment || !reviewDueDate(content)
  const notes = (content.notes ?? '').trim()
  const anyRated = content.hazards.some(
    (h) => h.initialRating || h.residualRating
  )

  return (
    <Page size='A4' orientation='landscape' style={styles.page}>
      {/* Repeats on every page */}
      <View style={styles.headerBlock} fixed>
        <Text style={styles.title}>{content.processOrActivity}</Text>
        {isLibrary && (
          <Text style={styles.banner}>
            Generic library template. Not a completed assessment.
          </Text>
        )}
        <View style={styles.fieldGrid}>
          {fields.map((field) => (
            <Field key={field.label} label={field.label} value={field.value} />
          ))}
        </View>
      </View>

      {notes !== '' && (
        <View style={styles.block}>
          <Text style={styles.blockLabel}>Notes</Text>
          <Text>{notes}</Text>
        </View>
      )}

      {content.notices.length > 0 && (
        <View style={styles.block}>
          {content.notices.map((notice, i) => (
            <Text key={i} style={{ marginBottom: 2 }}>
              {notice}
            </Text>
          ))}
        </View>
      )}

      <View style={styles.table}>
        <TableHeading />
        {content.hazards.map((hazard) => (
          <HazardRow key={hazard.id} hazard={hazard} />
        ))}
      </View>

      {anyRated && <MatrixKey />}

      <View style={styles.footer} fixed>
        <Text>
          {[
            reference && `Ref ${reference}`,
            version != null &&
              `${signed ? 'Signed version' : 'Version'} ${version}`,
            !isLibrary && nextReview && `Next review ${nextReview}`
          ]
            .filter(Boolean)
            .join('  ·  ')}
        </Text>
        <Text
          render={({ pageNumber, totalPages }) =>
            `Page ${pageNumber} of ${totalPages}`
          }
        />
      </View>
    </Page>
  )
}

export function RiskAssessmentDocument(props: RiskAssessmentPDFProps) {
  const reference = props.content.reference ?? ''
  return (
    <Document title={`Risk assessment ${reference}`.trim()} author='Minato'>
      <RiskAssessmentPages {...props} />
    </Document>
  )
}

export async function generateRiskAssessmentPDF(
  props: RiskAssessmentPDFProps
): Promise<Buffer> {
  return renderToBuffer(<RiskAssessmentDocument {...props} />)
}

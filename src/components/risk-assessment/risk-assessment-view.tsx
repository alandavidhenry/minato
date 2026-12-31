// src/components/risk-assessment/risk-assessment-view.tsx
// Read view of a risk assessment (plan 1.3). Shows the header fields, the empty
// Notes field, notices and the hazard table. Each rating is Likelihood,
// Severity and Total risk; only Total risk is coloured by band. The table
// becomes stacked cards on a phone, and the page prints without the app chrome.
// Band colours come from semantic tokens, never palette classes.
import {
  type HeaderField,
  type RatingDisplay,
  headerFields,
  ratingDisplay
} from '@/lib/risk-assessment-view'
import { DEFAULT_RISK_MATRIX } from '@/lib/risk-matrix'
import type {
  RiskAssessmentContent,
  RiskBandId,
  RiskHazard,
  RiskRating
} from '@/types/risk-assessment'

export const BAND_CLASSES: Record<RiskBandId, string> = {
  acceptable: 'bg-risk-acceptable text-risk-acceptable-foreground',
  adequate: 'bg-risk-adequate text-risk-adequate-foreground',
  tolerable: 'bg-risk-tolerable text-risk-tolerable-foreground',
  unacceptable: 'bg-risk-unacceptable text-risk-unacceptable-foreground'
}

interface RiskAssessmentViewProps {
  content: RiskAssessmentContent
  /** Shown as the heading. Defaults to the activity or task. */
  title?: string
  /** The next review date, if a review has moved it */
  reviewDueAt?: string | null
  /** 'cards' never shows the wide table, for narrow columns such as signing */
  layout?: 'responsive' | 'cards'
}

function Value({ text }: { text: string }) {
  return text ? (
    <span className='whitespace-pre-line'>{text}</span>
  ) : (
    <span className='block h-5 border-b border-border' aria-label='Blank' />
  )
}

function HeaderGrid({ fields }: { fields: HeaderField[] }) {
  return (
    <dl className='grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3'>
      {fields.map((field) => (
        <div key={field.label} className='min-w-0'>
          <dt className='text-xs font-medium text-muted-foreground'>
            {field.label}
          </dt>
          <dd className='text-sm'>
            <Value text={field.value} />
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Total risk: the only cell coloured by band. Shows the score and band name. */
function TotalCell({ display }: { display: RatingDisplay }) {
  if (display.kind === 'unrated') {
    return <td className='p-2 text-center text-muted-foreground'>Unrated</td>
  }
  return (
    <td
      className={`p-2 text-center font-medium ${BAND_CLASSES[display.band.id]}`}
    >
      <span className='block text-base'>{display.score}</span>
      <span className='block text-xs'>{display.band.label}</span>
    </td>
  )
}

/** Likelihood, Severity and Total risk for one rating, as table cells */
function RatingCells({ rating }: { rating: RiskRating | null | undefined }) {
  return (
    <>
      <td className='p-2 text-center'>{rating?.likelihood ?? ''}</td>
      <td className='p-2 text-center'>{rating?.severity ?? ''}</td>
      <TotalCell display={ratingDisplay(rating)} />
    </>
  )
}

/** One rating on a phone card: likelihood, severity and total risk */
function RatingCard({
  label,
  rating
}: {
  label: string
  rating: RiskRating | null | undefined
}) {
  const display = ratingDisplay(rating)
  return (
    <div className='space-y-1'>
      <p className='text-xs text-muted-foreground'>{label}</p>
      <div className='grid grid-cols-3 gap-2 text-center text-sm'>
        <div>
          <p className='text-xs text-muted-foreground'>Likelihood</p>
          <p>{rating?.likelihood ?? ''}</p>
        </div>
        <div>
          <p className='text-xs text-muted-foreground'>Severity</p>
          <p>{rating?.severity ?? ''}</p>
        </div>
        <div
          className={
            display.kind === 'rated'
              ? `rounded px-1 py-1 ${BAND_CLASSES[display.band.id]}`
              : ''
          }
        >
          <p
            className={
              display.kind === 'rated'
                ? 'text-xs'
                : 'text-xs text-muted-foreground'
            }
          >
            Total risk
          </p>
          {display.kind === 'rated' ? (
            <p className='font-medium'>
              {display.score} {display.band.label}
            </p>
          ) : (
            <p className='text-muted-foreground'>Unrated</p>
          )}
        </div>
      </div>
    </div>
  )
}

function HazardCard({ hazard }: { hazard: RiskHazard }) {
  return (
    <article className='space-y-3 rounded-lg border border-border bg-card p-4 print:break-inside-avoid'>
      <h3 className='font-semibold whitespace-pre-line'>{hazard.hazard}</h3>
      <dl className='space-y-2 text-sm'>
        <div>
          <dt className='text-xs text-muted-foreground'>Those at risk</dt>
          <dd className='whitespace-pre-line'>{hazard.personsAtRisk}</dd>
        </div>
        <div>
          <dt className='text-xs text-muted-foreground'>
            Risk control measures
          </dt>
          <dd className='whitespace-pre-line'>{hazard.existingControls}</dd>
        </div>
        <div>
          <dt className='text-xs text-muted-foreground'>
            Further actions to control (optional)
          </dt>
          <dd className='whitespace-pre-line'>{hazard.furtherActions}</dd>
        </div>
      </dl>
      <RatingCard label='Initial rating' rating={hazard.initialRating} />
      <RatingCard label='Residual rating' rating={hazard.residualRating} />
    </article>
  )
}

function HazardTable({ hazards }: { hazards: RiskHazard[] }) {
  return (
    <div className='hidden md:block'>
      <table className='w-full border-collapse text-sm'>
        <thead>
          <tr className='border-b border-border text-left text-xs text-muted-foreground'>
            <th rowSpan={2} className='p-2 align-bottom font-medium'>
              Hazard and how harm can occur
            </th>
            <th rowSpan={2} className='p-2 align-bottom font-medium'>
              Those at risk
            </th>
            <th colSpan={3} className='p-2 text-center font-medium'>
              Initial rating
            </th>
            <th rowSpan={2} className='p-2 align-bottom font-medium'>
              Risk control measures
            </th>
            <th colSpan={3} className='p-2 text-center font-medium'>
              Residual rating
            </th>
            <th rowSpan={2} className='p-2 align-bottom font-medium'>
              Further actions to control (optional)
            </th>
          </tr>
          <tr className='border-b border-border text-center text-xs text-muted-foreground'>
            <th className='p-2 font-medium'>Likelihood</th>
            <th className='p-2 font-medium'>Severity</th>
            <th className='p-2 font-medium'>Total risk</th>
            <th className='p-2 font-medium'>Likelihood</th>
            <th className='p-2 font-medium'>Severity</th>
            <th className='p-2 font-medium'>Total risk</th>
          </tr>
        </thead>
        <tbody>
          {hazards.map((hazard) => (
            <tr
              key={hazard.id}
              className='border-b border-border align-top print:break-inside-avoid'
            >
              <td className='p-2 font-medium whitespace-pre-line'>
                {hazard.hazard}
              </td>
              <td className='p-2 whitespace-pre-line'>
                {hazard.personsAtRisk}
              </td>
              <RatingCells rating={hazard.initialRating} />
              <td className='p-2 whitespace-pre-line'>
                {hazard.existingControls}
              </td>
              <RatingCells rating={hazard.residualRating} />
              <td className='p-2 whitespace-pre-line'>
                {hazard.furtherActions}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function MatrixLegend() {
  return (
    <section aria-labelledby='risk-legend' className='space-y-2'>
      <h2 id='risk-legend' className='text-sm font-semibold'>
        Total risk bands
      </h2>
      <ul className='grid gap-2 sm:grid-cols-2'>
        {DEFAULT_RISK_MATRIX.bands.map((band) => (
          <li key={band.id} className='flex items-start gap-2 text-sm'>
            <span
              className={`mt-0.5 inline-block shrink-0 rounded px-2 py-0.5 text-xs font-medium ${BAND_CLASSES[band.id]}`}
            >
              {band.label} {band.minScore}–{band.maxScore}
            </span>
            <span className='text-muted-foreground'>{band.action}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function RiskAssessmentView({
  content,
  title,
  reviewDueAt,
  layout = 'responsive'
}: RiskAssessmentViewProps) {
  const hazards = content.hazards
  const anyRated = hazards.some((h) => h.initialRating || h.residualRating)

  return (
    <article className='space-y-6 print:space-y-4'>
      <header className='space-y-4'>
        <h1 className='text-xl font-semibold'>
          {title ?? content.processOrActivity}
        </h1>
        <HeaderGrid fields={headerFields(content, reviewDueAt)} />
        <section aria-label='Notes' className='space-y-1 text-sm'>
          <h2 className='text-xs font-medium text-muted-foreground'>Notes</h2>
          <Value text={content.notes ?? ''} />
        </section>
      </header>

      {content.notices.length > 0 && (
        <ul className='space-y-2 rounded-md border border-border bg-muted p-3 text-sm'>
          {content.notices.map((notice, i) => (
            <li key={i} className='whitespace-pre-line'>
              {notice}
            </li>
          ))}
        </ul>
      )}

      <section aria-label='Hazards' className='space-y-4'>
        {layout === 'responsive' && <HazardTable hazards={hazards} />}
        <div
          className={layout === 'cards' ? 'space-y-3' : 'space-y-3 md:hidden'}
        >
          {hazards.map((hazard) => (
            <HazardCard key={hazard.id} hazard={hazard} />
          ))}
        </div>
      </section>

      {anyRated && <MatrixLegend />}
    </article>
  )
}

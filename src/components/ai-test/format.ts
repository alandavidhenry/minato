/** Small amounts need more places: '$0.0044', '$2.20', '$1,200.00' */
export function formatDollars(amount: number | null): string {
  if (amount === null) return '–'
  const places = amount > 0 && amount < 0.1 ? 4 : 2
  return `$${amount.toLocaleString('en-GB', {
    minimumFractionDigits: places,
    maximumFractionDigits: places
  })}`
}

export function formatTokens(tokens: number): string {
  return tokens >= 1_000_000
    ? `${Math.round(tokens / 10_000) / 100}M`
    : `${Math.round(tokens / 1000)}K`
}

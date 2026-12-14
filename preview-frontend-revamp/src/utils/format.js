// Number and date formatting shared by the dashboard pages. Uses Intl so locales format correctly.

const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const compactFormat = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

const isNumber = (value) => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))

export const formatNumber = (value) => (isNumber(value) ? numberFormat.format(Number(value)) : '—')
export const formatCompact = (value) => (isNumber(value) ? compactFormat.format(Number(value)) : '—')
// The ad account's own currency, taken from the `labels` every analytics response carries.
// Unknown → the amount is shown without a code rather than a guessed one.
let accountCurrency = null
export const setAccountCurrency = (currency) => {
  accountCurrency = typeof currency === 'string' && currency ? currency : null
}
/** "Spend (USD)" when the account currency is known, otherwise just "Spend". */
export const withCurrency = (label) => (accountCurrency ? `${label} (${accountCurrency})` : label)
export const formatMoney = (value, currency = accountCurrency) => {
  if (!isNumber(value)) return '—'
  const amount = numberFormat.format(Number(value))
  return currency ? `${currency} ${amount}` : amount
}
export const formatRatio = (value) => (isNumber(value) ? `${Number(value).toFixed(2)}x` : '—')
export const formatPercent = (value, digits = 1) => (isNumber(value) ? `${Number(value).toFixed(digits)}%` : '—')

/** "↑ 12%" / "↓ 4%" for a change percentage, or "—" when unknown. */
export const formatChange = (value) => {
  if (!isNumber(value)) return '—'
  const number = Number(value)
  return `${number >= 0 ? '↑' : '↓'} ${Math.abs(number).toFixed(Math.abs(number) < 10 ? 1 : 0)}%`
}

export const formatShortDate = (value) => {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date)
    : ''
}

/** "2h ago", "Yesterday", "Nov 20" */
export const formatRelative = (value) => {
  const date = value ? new Date(value) : null
  if (!date || Number.isNaN(date.getTime())) return ''
  const minutes = Math.round((Date.now() - date.getTime()) / 60000)
  const relative = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' })
  if (minutes < 60) return relative.format(-Math.max(minutes, 0), 'minute')
  if (minutes < 60 * 24) return relative.format(-Math.round(minutes / 60), 'hour')
  if (minutes < 60 * 24 * 7) return relative.format(-Math.round(minutes / 1440), 'day')
  return formatShortDate(value)
}

/** Time-of-day greeting for the user's local clock. */
export const greeting = (date = new Date()) => {
  const hour = date.getHours()
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
}

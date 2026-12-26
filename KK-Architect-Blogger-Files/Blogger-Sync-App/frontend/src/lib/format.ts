const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const dateTimeFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export const formatDate = (iso?: string | null) => (iso ? dateFmt.format(new Date(iso)) : '—')
export const formatDateTime = (iso?: string | null) => (iso ? dateTimeFmt.format(new Date(iso)) : '—')

/** "3 min ago", "2 h ago", "5 days ago", then a date. */
export function timeAgo(iso?: string | null) {
  if (!iso) return 'never'
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  if (s < 86400 * 14) return `${Math.floor(s / 86400)} days ago`
  return formatDate(iso)
}

export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

export const monthLabel = (yyyyMm: string) => {
  const [y, m] = yyyyMm.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', { month: 'short' }).format(new Date(Date.UTC(y, m - 1, 1)))
}

/** "Cloud › General › General" -> "Cloud": hides the placeholder "General" levels. */
export const shortPath = (display: string) => display.split(' › ').filter((p, i) => i === 0 || p !== 'General').join(' › ')

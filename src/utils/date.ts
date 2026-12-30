export function formatDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

export function todayDateKey() {
  return formatDateKey(new Date())
}

export function shiftDateKey(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T00:00:00`)

  if (Number.isNaN(date.getTime())) {
    return todayDateKey()
  }

  date.setDate(date.getDate() + days)

  return formatDateKey(date)
}

export function buildDateRangeKeys(endDateKey: string, days: number): string[] {
  if (days <= 0) {
    return []
  }

  return Array.from({ length: days }, (_, index) => shiftDateKey(endDateKey, index - (days - 1)))
}

export function getMonthDateRange(date: Date): { startDate: string; endDate: string } {
  const year = date.getFullYear()
  const month = date.getMonth()
  const start = new Date(year, month, 1)
  const end = new Date(year, month + 1, 0)

  return {
    startDate: formatDateKey(start),
    endDate: formatDateKey(end),
  }
}

export function formatShortDateLabel(dateKey: string): string {
  const parts = dateKey.split('-')
  return parts.length === 3 ? `${parts[1]}/${parts[2]}` : dateKey
}

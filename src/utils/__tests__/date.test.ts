import { describe, expect, it } from 'vitest'

import {
  buildDateRangeKeys,
  formatDateKey,
  formatShortDateLabel,
  getMonthDateRange,
  shiftDateKey,
  todayDateKey,
} from '../date'

describe('date utils', () => {
  it('formats dates as YYYY-MM-DD with zero padding', () => {
    expect(formatDateKey(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(formatDateKey(new Date(2026, 11, 31))).toBe('2026-12-31')
  })

  it('shifts dates across month and year boundaries', () => {
    expect(shiftDateKey('2026-01-31', 1)).toBe('2026-02-01')
    expect(shiftDateKey('2026-03-01', -1)).toBe('2026-02-28')
    expect(shiftDateKey('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftDateKey('2026-01-01', -1)).toBe('2025-12-31')
  })

  it('falls back to today when given an invalid date key', () => {
    expect(shiftDateKey('not-a-date', 3)).toBe(todayDateKey())
  })

  it('builds ascending date range keys ending on the given date', () => {
    expect(buildDateRangeKeys('2026-03-02', 4)).toEqual(['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02'])
    expect(buildDateRangeKeys('2026-03-02', 0)).toEqual([])
  })

  it('computes month date range and short date labels', () => {
    expect(getMonthDateRange(new Date(2026, 1, 14))).toEqual({
      startDate: '2026-02-01',
      endDate: '2026-02-28',
    })
    expect(formatShortDateLabel('2026-06-15')).toBe('06/15')
    expect(formatShortDateLabel('invalid')).toBe('invalid')
  })
})

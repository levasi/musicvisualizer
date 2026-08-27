import { describe, expect, it } from 'vitest'
import { formatTrackTime } from '@/utils/formatTrackTime'

describe('formatTrackTime', () => {
  it('formats whole seconds as m:ss', () => {
    expect(formatTrackTime(0)).toBe('0:00')
    expect(formatTrackTime(4)).toBe('0:04')
    expect(formatTrackTime(62)).toBe('1:02')
    expect(formatTrackTime(182)).toBe('3:02')
  })

  it('floors fractional seconds and rejects negatives', () => {
    expect(formatTrackTime(1.9)).toBe('0:01')
    expect(formatTrackTime(-12)).toBe('0:00')
  })
})

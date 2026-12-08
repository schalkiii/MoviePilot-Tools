import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('html2canvas', () => ({ default: vi.fn() }))

import { getDefaultImageFilename } from '../utils/export-image'

afterEach(() => {
  vi.useRealTimers()
})

describe('getDefaultImageFilename', () => {
  it('按类型和时间生成文件名', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-08T03:04:05Z'))

    expect(getDefaultImageFilename()).toBe('mp-data-2026-12-08T03-04-05.png')
    expect(getDefaultImageFilename('sites')).toBe('mp-sites-2026-12-08T03-04-05.png')
    expect(getDefaultImageFilename('dashboard')).toBe(
      'mp-dashboard-2026-12-08T03-04-05.png',
    )
  })
})

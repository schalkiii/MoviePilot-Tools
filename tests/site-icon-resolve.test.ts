import { beforeEach, describe, expect, it, vi } from 'vitest'

const packSync = vi.hoisted(() => vi.fn())
const discover = vi.hoisted(() => vi.fn())
const apiIcon = vi.hoisted(() => vi.fn())

vi.mock('../services/site-icon-pack', () => ({
  ensureIconPackReady: vi.fn(async () => undefined),
  getLocalIconFromPack: vi.fn(() => null),
  getLocalIconFromPackSync: packSync,
  normalizeHost: (value: string) =>
    value.replace(/^https?:\/\//i, '').split('/')[0].toLowerCase(),
  extractRegistrableDomain: (host: string) => host.split('.').slice(-2).join('.'),
}))

vi.mock('../services/favicon-discover', () => ({
  discoverFaviconUrl: discover,
  discoverFaviconsBatch: vi.fn(async () => ({})),
  getCachedFaviconsBatch: vi.fn(async () => ({})),
  staticFaviconCandidates: (host: string) => [`https://${host}/favicon.ico`],
}))

vi.mock('../services/site-stat', () => ({
  fetchSiteIconById: apiIcon,
  fetchConnectionStats: vi.fn(),
  fetchUserDataLatest: vi.fn(),
  refreshSiteUserData: vi.fn(),
}))

vi.mock('../services/site-supporting', () => ({
  fetchSupportingSites: vi.fn(async () => ({})),
}))

import { resolveSiteIcon } from '../services/site-icon'

beforeEach(() => {
  vi.clearAllMocks()
  packSync.mockReturnValue(null)
  discover.mockResolvedValue(null)
  apiIcon.mockResolvedValue(null)
})

describe('resolveSiteIcon 优先级', () => {
  it('图标包命中时直接返回，不再请求 API 或 favicon', async () => {
    packSync.mockReturnValue('chrome-extension://pack/icon.png')
    await expect(resolveSiteIcon('example.test', { siteId: 3 })).resolves.toBe(
      'chrome-extension://pack/icon.png',
    )
    expect(apiIcon).not.toHaveBeenCalled()
    expect(discover).not.toHaveBeenCalled()
  })

  it('站点自带 icon 优先于 API', async () => {
    await expect(
      resolveSiteIcon('example.test', {
        siteIcon: 'data:image/png;base64,AAA',
        siteId: 3,
      }),
    ).resolves.toBe('data:image/png;base64,AAA')
    expect(apiIcon).not.toHaveBeenCalled()
  })

  it('没有自带 icon 时用 MP API', async () => {
    apiIcon.mockResolvedValue('https://mp.test/icon.png')
    await expect(resolveSiteIcon('example.test', { siteId: 3 })).resolves.toBe(
      'https://mp.test/icon.png',
    )
    expect(discover).not.toHaveBeenCalled()
  })

  it('API 无图标时走 favicon 发现', async () => {
    discover.mockResolvedValue('https://example.test/static/favicon.ico')
    await expect(
      resolveSiteIcon('example.test', { siteId: 3, allowApi: false }),
    ).resolves.toBe('https://example.test/static/favicon.ico')
  })

  it('发现失败时回退站点自身 /favicon.ico', async () => {
    discover.mockRejectedValue(new Error('offline'))
    await expect(
      resolveSiteIcon('example.test', { allowApi: false }),
    ).resolves.toBe('https://example.test/favicon.ico')
  })

  it('关闭 favicon 且没有其它来源时返回 null', async () => {
    await expect(
      resolveSiteIcon('example.test', { allowApi: false, allowFavicon: false }),
    ).resolves.toBeNull()
  })

  it('域名与 URL 都为空时直接返回 null', async () => {
    await expect(resolveSiteIcon('')).resolves.toBeNull()
    expect(packSync).not.toHaveBeenCalled()
  })
})

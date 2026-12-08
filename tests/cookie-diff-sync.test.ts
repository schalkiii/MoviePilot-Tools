import { afterEach, describe, expect, it, vi } from 'vitest'
import { collectSiteCookies, hasCookieDiff, syncSiteToServer } from '../services/site-manage'
import { getDomainCookies } from '../utils/cookie'
import type { Site } from '../services/site-manage'

describe('Cookie 差异比对 (hasCookieDiff)', () => {
  it('当两端 Cookie 完全一致时，返回 false', () => {
    const server = 'c_secure_uid=12345; c_secure_pass=abcdef123456'
    const browser = 'c_secure_uid=12345; c_secure_pass=abcdef123456'
    expect(hasCookieDiff(server, browser)).toBe(false)
  })

  it('键的顺序不同时，应判定为一致 (false)', () => {
    const server = 'c_secure_uid=12345; c_secure_pass=abcdef123456'
    const browser = 'c_secure_pass=abcdef123456; c_secure_uid=12345'
    expect(hasCookieDiff(server, browser)).toBe(false)
  })

  it('浏览器多出统计、CDN 或偏好等无害噪声 Cookie 时，应判定为一致 (false)', () => {
    const server = 'c_secure_uid=12345; c_secure_pass=abcdef123456'
    const browser =
      'c_secure_uid=12345; c_secure_pass=abcdef123456; cf_clearance=noise123; _ga=GA1.2.345; theme=dark; lang=zh_CN; hm_lvt_abc=123456'
    expect(hasCookieDiff(server, browser)).toBe(false)
  })

  it('服务端关键凭证值被修改时，应判定为有差异 (true)', () => {
    const server = 'c_secure_uid=12345; c_secure_pass=old_pass'
    const browser = 'c_secure_uid=12345; c_secure_pass=new_pass'
    expect(hasCookieDiff(server, browser)).toBe(true)
  })

  it('服务端缺少凭证项时，应判定为有差异 (true)', () => {
    const server = 'c_secure_uid=12345'
    const browser = 'c_secure_uid=12345; c_secure_pass=abcdef'
    expect(hasCookieDiff(server, browser)).toBe(true)
  })

  it('浏览器缺少服务端的凭据时，应判定为有差异 (true)', () => {
    const server = 'c_secure_uid=12345; c_secure_pass=abcdef'
    const browser = 'c_secure_uid=12345'
    expect(hasCookieDiff(server, browser)).toBe(true)
  })
})

describe('getDomainCookies 抓取', () => {
  const originalChrome = globalThis.chrome

  afterEach(() => {
    globalThis.chrome = originalChrome
  })

  it('能同时结合 url 与 domain 查询并合并去重父级与子级 Cookie', async () => {
    const mockCookiesByUrl = [
      { name: 'parent_auth', value: 'root123', domain: '.ptsite.test', path: '/' },
      { name: 'sub_session', value: 'sub456', domain: 'sub.ptsite.test', path: '/' },
    ]
    const mockCookiesByDomain = [
      { name: 'sub_session', value: 'sub456', domain: 'sub.ptsite.test', path: '/' },
      { name: 'domain_extra', value: 'ext789', domain: 'sub.ptsite.test', path: '/' },
    ]

    globalThis.chrome = {
      cookies: {
        getAll: vi.fn(
          (
            details: { url?: string; domain?: string },
            cb: (c: typeof mockCookiesByUrl) => void,
          ) => {
            if (details.url) {
              cb(mockCookiesByUrl)
            } else {
              cb(mockCookiesByDomain)
            }
          },
        ),
      },
    } as unknown as typeof chrome

    const result = await getDomainCookies('https://sub.ptsite.test')
    expect(result).toContain('parent_auth=root123')
    expect(result).toContain('sub_session=sub456')
    expect(result).toContain('domain_extra=ext789')
  })
})

import { api } from '../core/http'

describe('collectSiteCookies 采集口径', () => {
  const originalChrome = globalThis.chrome

  afterEach(() => {
    globalThis.chrome = originalChrome
  })

  it('同时读取站点域名与站点地址主机，并合并同名 Cookie', async () => {
    globalThis.chrome = {
      cookies: {
        getAll: vi.fn(
          (details: { url?: string; domain?: string }, cb: (c: unknown[]) => void) => {
            if (details.url === 'https://xloli.cc/') {
              cb([{ name: 'c_secure_uid', value: '1', domain: '.xloli.cc' }])
            } else if (details.url === 'https://mua.xloli.cc/') {
              cb([
                { name: 'c_secure_uid', value: '1', domain: '.xloli.cc' },
                { name: 'c_secure_pass', value: '2', domain: 'mua.xloli.cc' },
              ])
            } else {
              cb([])
            }
          },
        ),
      },
    } as unknown as typeof chrome

    await expect(
      collectSiteCookies({ domain: 'xloli.cc', url: 'https://mua.xloli.cc/' }),
    ).resolves.toBe('c_secure_uid=1; c_secure_pass=2')
  })

  it('域名查询与地址查询出现同名 Cookie 时，以地址主机结果为准', async () => {
    globalThis.chrome = {
      cookies: {
        getAll: vi.fn(
          (details: { url?: string; domain?: string }, cb: (c: unknown[]) => void) => {
            if (details.domain) {
              cb([{ name: 'c_secure_pass', value: 'stale', domain: '.xloli.cc' }])
            } else {
              cb([{ name: 'c_secure_pass', value: 'fresh', domain: 'mua.xloli.cc' }])
            }
          },
        ),
      },
    } as unknown as typeof chrome

    await expect(
      collectSiteCookies({ domain: 'xloli.cc', url: 'https://mua.xloli.cc/' }),
    ).resolves.toBe('c_secure_pass=fresh')
  })

  it('浏览器未提供 cookies 接口时返回空串而不抛错', async () => {
    globalThis.chrome = undefined as unknown as typeof chrome
    await expect(collectSiteCookies({ domain: 'xloli.cc', url: 'https://xloli.cc/' })).resolves.toBe('')
  })
})

describe('syncSiteToServer 写入逻辑', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('优先复用已解析的 site.browserCookies，并走 Cookie 专用接口', async () => {
    const post = vi
      .spyOn(api, 'post')
      .mockResolvedValue({ ok: true, status: 200, data: { success: true } })
    const put = vi
      .spyOn(api, 'put')
      .mockResolvedValue({ ok: true, status: 200, data: { success: true } })

    const site: Site = {
      id: 1,
      name: '测试站',
      url: 'https://pt.test',
      cookie: 'old_cookie=1',
      browserCookies: 'c_secure_uid=999; c_secure_pass=valid',
    }

    const outcome = await syncSiteToServer(site)
    expect(outcome.ok).toBe(true)
    expect(post).toHaveBeenCalledWith(
      '/api/v1/site/cookie/1/set',
      expect.objectContaining({
        cookie: 'c_secure_uid=999; c_secure_pass=valid',
        ua: globalThis.navigator?.userAgent,
      }),
    )
    expect(put).not.toHaveBeenCalled()
  })

  it('服务端没有 Cookie 专用接口时回退整对象更新', async () => {
    vi.spyOn(api, 'post').mockResolvedValue({
      ok: false,
      status: 404,
      data: { detail: 'Not Found' },
    })
    const put = vi
      .spyOn(api, 'put')
      .mockResolvedValue({ ok: true, status: 200, data: { success: true } })

    const site: Site = {
      id: 2,
      name: '测试站',
      url: 'https://pt.test',
      cookie: 'old=1',
      browserCookies: 'new=2',
    }

    await expect(syncSiteToServer(site)).resolves.toMatchObject({ ok: true })
    expect(put).toHaveBeenCalledWith('/api/v1/site/', expect.objectContaining({ cookie: 'new=2' }))
  })

  it('整对象更新返回“站点已存在”时按失败上报', async () => {
    vi.spyOn(api, 'post').mockResolvedValue({ ok: false, status: 404, data: null })
    vi.spyOn(api, 'put').mockResolvedValue({
      ok: true,
      status: 200,
      data: { success: false, message: 'xloli.cc 站点已存在' },
    })

    const site: Site = {
      id: 3,
      name: '萝莉',
      url: 'https://mua.xloli.cc/',
      cookie: 'old=1',
      browserCookies: 'new=2',
    }

    const outcome = await syncSiteToServer(site)
    expect(outcome.ok).toBe(false)
    expect(outcome.message).toContain('站点已存在')
  })
})


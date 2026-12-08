import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  publicStore: { schema: 1 } as Record<string, unknown>,
  sites: [] as Array<Record<string, unknown>>,
  supporting: {} as Record<string, unknown>,
  cookies: {} as Record<string, Array<{ name: string; value: string }>>,
  posts: [] as Array<{ url: string; body: Record<string, unknown> }>,
  postResult: null as unknown,
}))

vi.mock('../core/http', () => ({
  api: {
    get: vi.fn(async (url: string) => {
      if (url === '/api/v1/site/supporting') {
        return { ok: true, status: 200, data: state.supporting }
      }
      if (url === '/api/v1/site/') {
        return { ok: true, status: 200, data: { data: state.sites } }
      }
      return { ok: true, status: 200, data: null }
    }),
    post: vi.fn(async (url: string, body: Record<string, unknown>) => {
      state.posts.push({ url, body })
      return state.postResult ?? { ok: true, status: 200, data: { success: true } }
    }),
    put: vi.fn(async () => ({ ok: true, status: 200, data: { success: true } })),
  },
}))

vi.mock('../core/store-repository', () => ({
  getPublicStore: vi.fn(async () => structuredClone(state.publicStore)),
  updatePublicStore: vi.fn(async () => structuredClone(state.publicStore)),
  storeRepository: {
    getCache: vi.fn(async () => null),
    setCache: vi.fn(async () => undefined),
  },
}))

vi.mock('../core/private-vault', () => ({
  getPrivateStore: vi.fn(async () => ({ schema: 1, sites: [] })),
  updatePrivateStore: vi.fn(async (mutate: (draft: Record<string, unknown>) => void) => {
    const draft: Record<string, unknown> = { schema: 1 }
    mutate(draft)
    return draft
  }),
}))

function site(partial: Record<string, unknown>): Record<string, unknown> {
  return {
    name: '站点',
    cookie: '',
    ua: 'UA-TEST',
    apikey: null,
    token: null,
    ...partial,
  }
}

function installChrome(): void {
  globalThis.chrome = {
    cookies: {
      getAll: (
        details: { url?: string; domain?: string },
        callback: (cookies: Array<{ name: string; value: string }>) => void,
      ) => {
        const host = details.url ? new URL(details.url).hostname : details.domain || ''
        callback(state.cookies[host] ?? [])
      },
    },
  } as unknown as typeof chrome
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.resetModules()
  state.publicStore = { schema: 1 }
  state.sites = []
  state.supporting = {}
  state.cookies = {}
  state.posts = []
  state.postResult = null
  vi.stubGlobal('navigator', { userAgent: 'UA-TEST' })
  installChrome()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('syncCookieUa 编排', () => {
  it('跳过禁用、不自动更新、API 与无浏览器登录态的站点，只写有差异的站点', async () => {
    state.publicStore = {
      schema: 1,
      sites: { disabledIds: [1], autoUpdateDisabledIds: [2] },
    }
    state.sites = [
      site({ id: 1, domain: 'a.test', url: 'https://a.test/', cookie: 'sid=old' }),
      site({ id: 2, domain: 'b.test', url: 'https://b.test/', cookie: 'sid=old' }),
      site({ id: 3, domain: 'c.test', url: 'https://c.test/', apikey: 'key' }),
      site({ id: 4, domain: 'd.test', url: 'https://d.test/', cookie: 'keep=server' }),
      site({ id: 5, domain: 'e.test', url: 'https://e.test/', cookie: 'sid=old' }),
      site({ id: 6, domain: 'f.test', url: 'https://f.test/', cookie: 'sid=same' }),
    ]
    state.cookies = {
      'a.test': [{ name: 'sid', value: 'new' }],
      'b.test': [{ name: 'sid', value: 'new' }],
      'e.test': [{ name: 'sid', value: 'new' }],
      'f.test': [{ name: 'sid', value: 'same' }],
    }

    const { syncCookieUa } = await import('../services/cookie-sync')
    const result = await syncCookieUa('manual')

    expect(result.updated).toBe(1)
    expect(result.failed).toEqual([])
    expect(result.skipped).toBe(5)
    expect(state.posts).toHaveLength(1)
    expect(state.posts[0].url).toBe('/api/v1/site/cookie/5/set')
    expect(state.posts[0].body).toMatchObject({ cookie: 'sid=new', ua: 'UA-TEST' })
  })

  it('无浏览器 Cookie 时不清空服务器已有 Cookie', async () => {
    state.sites = [site({ id: 4, domain: 'd.test', url: 'https://d.test/', cookie: 'keep=server' })]

    const { syncCookieUa } = await import('../services/cookie-sync')
    const result = await syncCookieUa('manual')

    expect(result.updated).toBe(0)
    expect(result.skipped).toBe(1)
    expect(state.posts).toHaveLength(0)
  })

  it('登录 Cookie 只落在适配站点地址主机时也能同步', async () => {
    state.supporting = { 'g.test': { id: 9, name: 'G站', url: 'https://login.g.test/' } }
    state.sites = [site({ id: 8, domain: 'g.test', url: 'https://h.g.test/', cookie: '' })]
    state.cookies = { 'login.g.test': [{ name: 'sid', value: 'ok' }] }

    const { syncCookieUa } = await import('../services/cookie-sync')
    const result = await syncCookieUa('manual')

    expect(result.updated).toBe(1)
    expect(state.posts[0]).toMatchObject({
      url: '/api/v1/site/cookie/8/set',
      body: { cookie: 'sid=ok' },
    })
  })

  it('服务端返回 success:false 时计入失败明细', async () => {
    state.sites = [site({ id: 7, name: '萝莉', domain: 'x.test', url: 'https://x.test/', cookie: 'sid=old' })]
    state.cookies = { 'x.test': [{ name: 'sid', value: 'new' }] }
    state.postResult = { ok: true, status: 200, data: { success: false, message: 'x.test 站点已存在' } }

    const { syncCookieUa } = await import('../services/cookie-sync')
    const result = await syncCookieUa('manual')

    expect(result.updated).toBe(0)
    expect(result.failed).toEqual([{ name: '萝莉', message: 'x.test 站点已存在' }])
  })
})

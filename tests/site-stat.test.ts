import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.hoisted(() => vi.fn())
const post = vi.hoisted(() => vi.fn())

vi.mock('../core/http', () => ({ api: { get, post } }))

import {
  fetchConnectionStats,
  fetchSiteIconById,
  fetchUserDataLatest,
  refreshSiteUserData,
} from '../services/site-stat'

const ok = (data: unknown) => ({ ok: true, status: 200, data })

beforeEach(() => {
  get.mockReset()
  post.mockReset()
})

describe('fetchConnectionStats', () => {
  it('直接数组、data 包裹、items 包裹三种形态都能解出', async () => {
    get.mockResolvedValueOnce(ok([{ domain: 'a.test' }]))
    await expect(fetchConnectionStats()).resolves.toEqual([{ domain: 'a.test' }])

    get.mockResolvedValueOnce(ok({ data: [{ domain: 'b.test' }] }))
    await expect(fetchConnectionStats()).resolves.toEqual([{ domain: 'b.test' }])

    get.mockResolvedValueOnce(ok({ items: [{ domain: 'c.test' }] }))
    await expect(fetchConnectionStats()).resolves.toEqual([{ domain: 'c.test' }])
  })

  it('过滤没有域名的项', async () => {
    get.mockResolvedValueOnce(ok([{ domain: 'a.test' }, { name: '无域名' }, null]))
    await expect(fetchConnectionStats()).resolves.toEqual([{ domain: 'a.test' }])
  })

  it('请求失败时返回空数组', async () => {
    get.mockResolvedValueOnce({ ok: false, status: 500, data: null })
    await expect(fetchConnectionStats()).resolves.toEqual([])
  })
})

describe('fetchUserDataLatest', () => {
  it('解出 data 包裹的列表', async () => {
    get.mockResolvedValueOnce(ok({ data: [{ domain: 'a.test', uploaded: 1 }] }))
    await expect(fetchUserDataLatest()).resolves.toEqual([{ domain: 'a.test', uploaded: 1 }])
  })

  it('请求失败时返回空数组', async () => {
    get.mockResolvedValueOnce({ ok: false, status: 404, data: null })
    await expect(fetchUserDataLatest()).resolves.toEqual([])
  })
})

describe('refreshSiteUserData', () => {
  it('成功时返回后端消息', async () => {
    post.mockResolvedValueOnce(ok({ success: true, message_i18n: '已刷新' }))
    await expect(refreshSiteUserData(9)).resolves.toEqual({ success: true, message: '已刷新' })
    expect(post).toHaveBeenCalledWith('/api/v1/site/userdata/9')
  })

  it('success 为 false 时按失败返回 detail', async () => {
    post.mockResolvedValueOnce(ok({ success: false, detail: '站点未配置' }))
    await expect(refreshSiteUserData(9)).resolves.toEqual({
      success: false,
      message: '站点未配置',
    })
  })

  it('HTTP 失败时优先用 error 文案', async () => {
    post.mockResolvedValueOnce({ ok: false, status: 502, data: null, error: '网关错误' })
    await expect(refreshSiteUserData(9)).resolves.toEqual({ success: false, message: '网关错误' })
  })

  it('HTTP 失败且无文案时给出状态码', async () => {
    post.mockResolvedValueOnce({ ok: false, status: 500, data: null })
    await expect(refreshSiteUserData(9)).resolves.toEqual({
      success: false,
      message: '请求失败（500）',
    })
  })
})

describe('fetchSiteIconById', () => {
  it('站点 ID 为 0 时直接返回 null，不发请求', async () => {
    await expect(fetchSiteIconById(0)).resolves.toBeNull()
    expect(get).not.toHaveBeenCalled()
  })

  it('字符串形态支持 data URL 与 http 地址', async () => {
    get.mockResolvedValueOnce(ok('data:image/png;base64,AAA'))
    await expect(fetchSiteIconById(1)).resolves.toBe('data:image/png;base64,AAA')

    get.mockResolvedValueOnce(ok('https://img.test/icon.png'))
    await expect(fetchSiteIconById(1)).resolves.toBe('https://img.test/icon.png')
  })

  it('对象形态支持 data 字符串、data.icon 与顶层 icon', async () => {
    get.mockResolvedValueOnce(ok({ data: 'https://img.test/a.png' }))
    await expect(fetchSiteIconById(1)).resolves.toBe('https://img.test/a.png')

    get.mockResolvedValueOnce(ok({ data: { icon: 'https://img.test/b.png' } }))
    await expect(fetchSiteIconById(1)).resolves.toBe('https://img.test/b.png')

    get.mockResolvedValueOnce(ok({ icon: 'https://img.test/c.png' }))
    await expect(fetchSiteIconById(1)).resolves.toBe('https://img.test/c.png')
  })

  it('请求失败或数据为空时返回 null', async () => {
    get.mockResolvedValueOnce({ ok: false, status: 404, data: null })
    await expect(fetchSiteIconById(1)).resolves.toBeNull()

    get.mockResolvedValueOnce(ok(null))
    await expect(fetchSiteIconById(1)).resolves.toBeNull()

    get.mockResolvedValueOnce(ok({ icon: 123 }))
    await expect(fetchSiteIconById(1)).resolves.toBeNull()
  })
})

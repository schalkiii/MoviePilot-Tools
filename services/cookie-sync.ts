// Cookie/UA 自动更新：读取浏览器各站点 Cookie/UA，同步（覆盖）到 MP 服务器站点配置
// Cookie 和 UA 在每日首次运行及配置的固定间隔到期时更新。
import { STORAGE_KEYS, storageGet, storageSet } from '../core/storage'
import {
  collectCookiesForHosts,
  cookieHostsForSite,
  fetchSites,
  hasCookieDiff,
  hasUADiff,
  siteLabel,
  supportingKeySet,
  syncSiteToServer,
  withSiteDisableStates,
} from './site-manage'
import { fetchSupportingSites } from './site-supporting'
import { ALARM, reconfigureAlarm } from '../core/alarms'

export interface CookieUaConfig {
  /** 每日首次打开/扩展启动时自动更新（推荐） */
  dailyFirstEnabled: boolean
  /** 按间隔定时更新 */
  intervalEnabled: boolean
  /** 定时间隔（分钟） */
  intervalMinutes: number
}

/** Cookie 和 UA 自动更新的可选间隔。 */
export const COOKIE_UA_INTERVAL_PRESETS = [
  { label: '30 分钟', value: 30 },
  { label: '1 小时', value: 60 },
  { label: '3 小时', value: 180 },
  { label: '6 小时', value: 360 },
  { label: '12 小时', value: 720 },
  { label: '1 天', value: 1440 },
  { label: '3 天', value: 4320 },
  { label: '5 天', value: 7200 },
  { label: '10 天', value: 14400 },
  { label: '15 天', value: 21600 },
  { label: '20 天', value: 28800 },
  { label: '30 天', value: 43200 },
] as const

const DEFAULT: CookieUaConfig = {
  dailyFirstEnabled: false,
  intervalEnabled: false,
  intervalMinutes: 360,
}

/** 跳过原因计数：禁用、不自动更新、API 站点、浏览器无登录态、无差异 */
export interface CookieUaSkipDetail {
  disabled: number
  updateDisabled: number
  api: number
  noCookie: number
  noDiff: number
}

/** 单次同步结果：成功数、跳过数与失败明细 */
export interface CookieUaSyncResult {
  updated: number
  skipped: number
  skippedDetail: CookieUaSkipDetail
  failed: Array<{ name: string; message: string }>
}

function normalizeIntervalMinutes(value?: number): number {
  const matched = COOKIE_UA_INTERVAL_PRESETS.find((item) => item.value === value)
  return matched?.value ?? DEFAULT.intervalMinutes
}

function todayKey(date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export async function loadCookieUaConfig(): Promise<CookieUaConfig> {
  const raw = await storageGet<Partial<CookieUaConfig>>(STORAGE_KEYS.COOKIE_UA_CONFIG)
  if (!raw) return { ...DEFAULT }
  return {
    dailyFirstEnabled: !!raw.dailyFirstEnabled,
    intervalEnabled: !!raw.intervalEnabled,
    intervalMinutes: normalizeIntervalMinutes(raw.intervalMinutes),
  }
}

export async function saveCookieUaConfig(cfg: CookieUaConfig): Promise<void> {
  const next: CookieUaConfig = {
    dailyFirstEnabled: !!cfg.dailyFirstEnabled,
    intervalEnabled: !!cfg.intervalEnabled,
    intervalMinutes: normalizeIntervalMinutes(cfg.intervalMinutes),
  }
  await storageSet(STORAGE_KEYS.COOKIE_UA_CONFIG, next)
  // 仅「定时更新」开关控制 alarm
  await reconfigureAlarm(ALARM.COOKIE_UA_UPDATE, next.intervalEnabled, next.intervalMinutes)
}

export async function shouldRunDailyCookieUaUpdate(): Promise<boolean> {
  const last = await storageGet<string>(STORAGE_KEYS.COOKIE_UA_LAST_DAILY)
  return last !== todayKey()
}

export async function markDailyCookieUaUpdated(): Promise<void> {
  await storageSet(STORAGE_KEYS.COOKIE_UA_LAST_DAILY, todayKey())
}

/** 立即同步：遍历站点，将浏览器 Cookie/UA 覆盖到服务器，返回本次同步结果 */
export async function syncCookieUa(
  _reason: 'daily' | 'interval' | 'manual' = 'manual',
): Promise<CookieUaSyncResult> {
  // 一次读取公共存储，带上用户设置的“禁用 / 不自动更新”标记
  const sites = await withSiteDisableStates(await fetchSites())
  // 适配站点字典用于补齐采集主机，与列表页判定用同一套口径
  const supporting = await fetchSupportingSites()
  const supportingKeys = supportingKeySet(supporting)
  const ua = globalThis.navigator?.userAgent ?? ''
  const result: CookieUaSyncResult = {
    updated: 0,
    skipped: 0,
    skippedDetail: { disabled: 0, updateDisabled: 0, api: 0, noCookie: 0, noDiff: 0 },
    failed: [],
  }
  const skip = (reason: keyof CookieUaSkipDetail): void => {
    result.skipped++
    result.skippedDetail[reason]++
  }

  for (const site of sites) {
    if (!site.domain) {
      skip('noCookie')
      continue
    }
    // 跳过用户手动禁用的站点，以及标记为“不自动更新”的站点
    if (site.isDisabled) {
      skip('disabled')
      continue
    }
    if (site.isUpdateDisabled) {
      skip('updateDisabled')
      continue
    }
    // API 站点没有浏览器 Cookie，不做 Cookie 同步
    if (site.apikey || site.token) {
      skip('api')
      continue
    }
    // 域名、地址主机、适配域名与适配站点地址主机都读，避免漏掉 host-only 登录 Cookie
    const cookie = await collectCookiesForHosts(
      cookieHostsForSite(site, supportingKeys, supporting),
    )
    if (!cookie.trim()) {
      // 浏览器没有该站登录态，跳过，避免把服务器已有 Cookie 清空
      skip('noCookie')
      continue
    }
    if (!hasCookieDiff(site.cookie, cookie) && !hasUADiff(site.ua, ua)) {
      skip('noDiff')
      continue
    }
    // 只写 Cookie/UA，不碰 URL 等字段（整对象 PUT 会被服务端域名查重拦下）
    const outcome = await syncSiteToServer({ ...site, browserCookies: cookie })
    if (outcome.ok) result.updated++
    else
      result.failed.push({
        name: siteLabel(site),
        message: outcome.message || '更新失败',
      })
  }

  return result
}

/** 每日首次：若开启且今日未跑过则同步 */
export async function runDailyCookieUaIfNeeded(): Promise<CookieUaSyncResult | null> {
  const cfg = await loadCookieUaConfig()
  if (!cfg.dailyFirstEnabled) return null
  if (!(await shouldRunDailyCookieUaUpdate())) return null
  const result = await syncCookieUa('daily')
  // 有失败项就不落「今天已跑」标记，当天再次启动或定时任务会继续重试
  if (!result.failed.length) await markDailyCookieUaUpdated()
  return result
}

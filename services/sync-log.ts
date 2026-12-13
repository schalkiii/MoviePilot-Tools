// 同步日志：把每次 Cookie/UA 更新的过程与结果落盘，供「同步日志」页面回看
import { storage } from 'wxt/storage'

export type SyncLogLevel = 'info' | 'success' | 'warn' | 'error'

export interface SyncLogEntry {
  at: number
  level: SyncLogLevel
  /** 关联站点名，单条流程日志可为空 */
  site?: string
  message: string
}

export type SyncRunKind = 'single' | 'batch' | 'auto'

export interface SyncLogRun {
  id: string
  kind: SyncRunKind
  title: string
  startedAt: number
  finishedAt: number | null
  total: number
  done: number
  updated: number
  failed: number
  skipped: number
  entries: SyncLogEntry[]
}

/** 仅本地保留最近若干次运行，避免长期占用扩展存储 */
const RUNS_KEY = 'local:mpt2.syncLog' as const
const MAX_RUNS = 10
const MAX_ENTRIES = 300

function normalizeRun(value: unknown): SyncLogRun | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Partial<SyncLogRun>
  if (typeof raw.id !== 'string' || !raw.id || typeof raw.startedAt !== 'number') return null
  return {
    id: raw.id,
    kind: raw.kind === 'single' || raw.kind === 'auto' ? raw.kind : 'batch',
    title: typeof raw.title === 'string' ? raw.title : '同步记录',
    startedAt: raw.startedAt,
    finishedAt: typeof raw.finishedAt === 'number' ? raw.finishedAt : null,
    total: typeof raw.total === 'number' ? raw.total : 0,
    done: typeof raw.done === 'number' ? raw.done : 0,
    updated: typeof raw.updated === 'number' ? raw.updated : 0,
    failed: typeof raw.failed === 'number' ? raw.failed : 0,
    skipped: typeof raw.skipped === 'number' ? raw.skipped : 0,
    entries: Array.isArray(raw.entries)
      ? raw.entries
          .filter((entry): entry is SyncLogEntry => !!entry && typeof entry === 'object')
          .map((entry): SyncLogEntry => ({
            at: typeof entry.at === 'number' ? entry.at : raw.startedAt!,
            level:
              entry.level === 'success' || entry.level === 'warn' || entry.level === 'error'
                ? entry.level
                : 'info',
            site: typeof entry.site === 'string' && entry.site ? entry.site : undefined,
            message: typeof entry.message === 'string' ? entry.message : '',
          }))
          .slice(-MAX_ENTRIES)
      : [],
  }
}

export function createSyncRun(kind: SyncRunKind, title: string, total: number): SyncLogRun {
  return {
    id: `sync-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    kind,
    title,
    startedAt: Date.now(),
    finishedAt: null,
    total: Math.max(0, Math.floor(total)),
    done: 0,
    updated: 0,
    failed: 0,
    skipped: 0,
    entries: [],
  }
}

export async function loadSyncLogRuns(): Promise<SyncLogRun[]> {
  const raw = await storage.getItem<unknown>(RUNS_KEY)
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => normalizeRun(item))
    .filter((item): item is SyncLogRun => !!item)
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, MAX_RUNS)
}

/** 按 id 覆盖写入一条运行记录；调用方无需关心已有历史 */
export async function saveSyncLogRun(run: SyncLogRun): Promise<void> {
  const stored = await loadSyncLogRuns()
  const snapshot: SyncLogRun = {
    ...run,
    entries: run.entries.slice(-MAX_ENTRIES),
  }
  const next = [snapshot, ...stored.filter((item) => item.id !== run.id)]
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, MAX_RUNS)
  await storage.setItem(RUNS_KEY, next)
}

export async function clearSyncLogRuns(): Promise<void> {
  await storage.removeItem(RUNS_KEY)
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

export function formatLogTime(value: number): string {
  const date = new Date(value)
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
}

export function formatLogDateTime(value: number): string {
  const date = new Date(value)
  return `${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

export function formatRunAsText(run: SyncLogRun): string {
  const head = `${run.title} ${formatLogDateTime(run.startedAt)} 成功 ${run.updated} / 失败 ${run.failed} / 跳过 ${run.skipped}`
  const lines = run.entries.map(
    (entry) =>
      `[${formatLogTime(entry.at)}]${entry.site ? ` [${entry.site}]` : ''} ${entry.message}`,
  )
  return [head, ...lines].join('\n')
}

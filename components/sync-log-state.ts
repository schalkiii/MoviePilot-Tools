// 同步进度与日志的界面状态：站点页、设置页共用一份，弹窗挂在外壳上
import { reactive } from 'vue'
import {
  clearSyncLogRuns,
  createSyncRun,
  loadSyncLogRuns,
  saveSyncLogRun,
  type SyncLogLevel,
  type SyncLogRun,
  type SyncRunKind,
} from '../services/sync-log'

const MAX_MEMORY_RUNS = 10

export const syncLogState = reactive({
  visible: false,
  runs: [] as SyncLogRun[],
  expanded: [] as string[],
})

let activeId = ''

export function activeSyncRun(): SyncLogRun | null {
  return syncLogState.runs.find((item) => item.id === activeId) ?? null
}

export function isSyncRunning(): boolean {
  const run = activeSyncRun()
  return !!run && run.finishedAt === null
}

/** 开始一次新的更新：弹窗立即打开，并把新记录展开 */
export function startSyncRun(kind: SyncRunKind, title: string, total = 0): SyncLogRun {
  const run = createSyncRun(kind, title, total)
  activeId = run.id
  syncLogState.runs = [run, ...syncLogState.runs.filter((item) => item.id !== run.id)].slice(
    0,
    MAX_MEMORY_RUNS,
  )
  syncLogState.expanded = [run.id]
  syncLogState.visible = true
  return run
}

export function pushSyncLog(
  level: SyncLogLevel,
  message: string,
  site?: string,
): void {
  const run = activeSyncRun()
  if (!run) return
  run.entries.push({ at: Date.now(), level, site, message })
  if (run.entries.length > 300) run.entries.splice(0, run.entries.length - 300)
}

export function updateSyncProgress(
  patch: Partial<Pick<SyncLogRun, 'total' | 'done' | 'updated' | 'failed' | 'skipped'>>,
): void {
  const run = activeSyncRun()
  if (!run) return
  Object.assign(run, patch)
}

/** 结束当前运行：补结束时间并落盘 */
export async function finishSyncRun(): Promise<void> {
  const run = activeSyncRun()
  if (!run) return
  if (run.finishedAt === null) run.finishedAt = Date.now()
  await saveSyncLogRun(run)
}

/** 打开日志页：当前进行中的记录 + 历史记录 */
export async function openSyncLog(): Promise<void> {
  const stored = await loadSyncLogRuns()
  const current = activeSyncRun()
  const merged = current
    ? [current, ...stored.filter((item) => item.id !== current.id)]
    : stored
  syncLogState.runs = merged.slice(0, MAX_MEMORY_RUNS)
  if (!syncLogState.expanded.length) {
    const first = syncLogState.runs[0]
    syncLogState.expanded = first ? [first.id] : []
  }
  syncLogState.visible = true
}

/** 只清历史，不动正在进行的记录 */
export async function clearSyncLogHistory(): Promise<void> {
  await clearSyncLogRuns()
  syncLogState.runs = syncLogState.runs.filter((item) => item.id === activeId)
}

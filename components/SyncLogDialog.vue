<template>
  <el-dialog
    v-model="syncLogState.visible"
    title="同步日志"
    width="100%"
    class="sync-log-dialog"
    modal-class="sync-log-dialog-modal"
    append-to-body
    destroy-on-close
    :fullscreen="true"
    :show-close="true"
    :close-on-click-modal="false"
  >
    <div class="sync-log">
      <div v-if="progressRun" class="sync-log-summary">
        <div class="sync-log-summary-head">
          <span class="sync-log-summary-title">{{ progressRun.title }}</span>
          <span class="sync-log-summary-percent">{{ percent }}%</span>
        </div>
        <el-progress
          :percentage="percent"
          :show-text="false"
          :stroke-width="6"
          :status="progressStatus"
        />
        <div class="sync-log-summary-meta">
          <span class="sync-log-chip is-ok">成功 {{ progressRun.updated }}</span>
          <span class="sync-log-chip is-bad">失败 {{ progressRun.failed }}</span>
          <span v-if="progressRun.skipped" class="sync-log-chip is-skip">跳过 {{ progressRun.skipped }}</span>
          <span class="sync-log-chip is-count">{{ progressRun.done }}/{{ progressRun.total || '?' }}</span>
          <span v-if="progressRun.finishedAt === null" class="sync-log-running">进行中</span>
        </div>
        <div v-if="currentLine" class="sync-log-summary-line">{{ currentLine }}</div>
      </div>

      <div class="sync-log-toolbar">
        <span class="sync-log-toolbar-title">记录（最近 {{ syncLogState.runs.length }} 次）</span>
        <button type="button" class="sync-log-link" @click="copyLatest">复制</button>
        <button type="button" class="sync-log-link is-danger" @click="clearHistory">清空</button>
      </div>

      <el-collapse v-model="syncLogState.expanded" class="sync-log-collapse">
        <el-collapse-item
          v-for="(run, index) in syncLogState.runs"
          :key="run.id"
          :name="run.id"
        >
          <template #title>
            <div class="sync-log-run">
              <span class="sync-log-run-title">{{ run.title }}</span>
              <span class="sync-log-run-meta">
                {{ formatLogDateTime(run.startedAt) }}
                <span v-if="run.finishedAt === null" class="sync-log-run-live">进行中</span>
                <span v-else>
                  成功 {{ run.updated }} · 失败 {{ run.failed }}
                  <template v-if="run.skipped"> · 跳过 {{ run.skipped }}</template>
                </span>
              </span>
            </div>
          </template>
          <div
            class="sync-log-list"
            :class="{ 'sync-log-list--live': index === 0 }"
          >
            <div v-if="!run.entries.length" class="sync-log-empty">暂无日志</div>
            <div
              v-for="(entry, entryIndex) in run.entries"
              :key="entryIndex"
              class="sync-log-line"
              :class="`is-${entry.level}`"
            >
              <span class="sync-log-time">{{ formatLogTime(entry.at) }}</span>
              <span v-if="entry.site" class="sync-log-site">{{ entry.site }}</span>
              <span class="sync-log-msg">{{ entry.message }}</span>
            </div>
          </div>
        </el-collapse-item>
      </el-collapse>
      <div v-if="!syncLogState.runs.length" class="sync-log-empty is-page">还没有同步记录</div>
    </div>
    <template #footer>
      <div class="sync-log-footer">
        <span class="sync-log-footer-note">日志只保留最近 10 次，最多 300 行</span>
        <el-button size="small" type="primary" @click="syncLogState.visible = false">关闭</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, watch } from 'vue'
import { ElMessage, confirmAction } from '../utils/ui'
import {
  formatLogDateTime,
  formatLogTime,
  formatRunAsText,
} from '../services/sync-log'
import {
  clearSyncLogHistory,
  syncLogState,
} from './sync-log-state'

const progressRun = computed(() => syncLogState.runs[0] ?? null)

const percent = computed(() => {
  const run = progressRun.value
  if (!run) return 0
  if (!run.total) return run.finishedAt ? 100 : 0
  return Math.min(100, Math.round((run.done / run.total) * 100))
})

const progressStatus = computed<'success' | 'exception' | undefined>(() => {
  const run = progressRun.value
  if (!run || run.finishedAt === null) return undefined
  return run.failed ? 'exception' : 'success'
})

const currentLine = computed(() => {
  const run = progressRun.value
  if (!run || !run.entries.length) return ''
  return run.entries[run.entries.length - 1].message
})

watch(
  () => progressRun.value?.entries.length ?? 0,
  async () => {
    await nextTick()
    const list = document.querySelector<HTMLElement>('.sync-log-list--live')
    if (list) list.scrollTop = list.scrollHeight
  },
)

async function copyLatest(): Promise<void> {
  const run = progressRun.value
  if (!run) return
  const text = formatRunAsText(run)
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success('日志已复制')
  } catch {
    ElMessage.error('复制失败')
  }
}

async function clearHistory(): Promise<void> {
  try {
    await confirmAction('确定清空历史同步日志吗？正在进行的记录会保留。', {
      title: '清空日志',
      kind: 'danger',
      confirmButtonText: '清空',
    })
  } catch {
    return
  }
  await clearSyncLogHistory()
  ElMessage.success('历史日志已清空')
}
</script>

<style scoped src="../styles/views/sync-log.css"></style>

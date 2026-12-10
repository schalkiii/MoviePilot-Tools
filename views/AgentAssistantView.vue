<template>
  <div class="agent-root">
    <div v-if="!capability.ready" class="agent-state">
      <div class="agent-state-loading" role="status" aria-live="polite">
        <div class="agent-state-loading__icon" aria-hidden="true">
          <span class="agent-state-spinner" />
        </div>
        <div class="agent-state-loading__title">检查智能助手可用性</div>
        <div class="agent-state-loading__desc">正在连接 MoviePilot…</div>
      </div>
    </div>
    <div v-else-if="!capability.enabled" class="agent-state">
      <div class="agent-state-card agent-state-card--warn">
        <div class="agent-state-title">智能助手未开启</div>
        <div class="agent-state-desc">{{ capability.message || '请在 MoviePilot 系统设置中启用 AI 智能助手。' }}</div>
      </div>
    </div>
    <div v-else class="agent-shell">
      <header class="agent-header">
        <div class="agent-title">
          <div class="agent-title__mark" aria-hidden="true">
            <span class="agent-mini-bot">
              <span class="agent-mini-bot__antenna" />
              <span class="agent-mini-bot__head">
                <span class="agent-mini-bot__face">
                  <span class="agent-mini-bot__eye agent-mini-bot__eye--left" />
                  <span class="agent-mini-bot__eye agent-mini-bot__eye--right" />
                </span>
              </span>
              <span class="agent-mini-bot__body" />
            </span>
          </div>
          <div class="agent-title__text">
            <div class="agent-title__status" :class="{ 'is-busy': sending || recording }">
              {{ statusText }}
            </div>
          </div>
        </div>
        <div class="agent-header-actions">
          <button
            type="button"
            class="agent-icon-btn"
            :class="{ 'is-active': showHistory }"
            title="历史会话"
            :disabled="sending || recording"
            @click="refreshHistory"
          >
            <svg viewBox="0 0 24 24" width="18" height="18"><path :d="mdiHistory" fill="currentColor" /></svg>
          </button>
          <button
            type="button"
            class="agent-icon-btn"
            title="新会话"
            :disabled="sending || recording"
            @click="startNewSession"
          >
            <svg viewBox="0 0 24 24" width="18" height="18"><path :d="mdiMessagePlusOutline" fill="currentColor" /></svg>
          </button>
        </div>
      </header>

      <div v-if="showHistory" class="agent-history">
        <div class="agent-history__header">历史会话</div>
        <div v-if="historyLoading && !sessions.length" class="agent-history__empty">正在加载历史会话…</div>
        <div v-else-if="!sessions.length" class="agent-history__empty">暂无历史会话</div>
        <div v-else class="agent-history__list">
          <div
            v-for="s in sessions"
            :key="s.sessionId"
            class="agent-history-item"
            :class="{ 'is-active': s.sessionId === sessionId }"
          >
            <button
              type="button"
              class="agent-history-item__main"
              :disabled="sending || recording"
              @click="openSession(s.sessionId)"
            >
              <span class="agent-history-item__content">
                <span class="agent-history-item__title">{{ s.title }}</span>
                <span v-if="s.channel" class="agent-history-item__channel">{{ s.channel }}</span>
                <span class="agent-history-item__time">{{ formatTime(s.updatedAt) }}</span>
              </span>
            </button>
            <button
              type="button"
              class="agent-history-item__delete"
              :disabled="sending && s.sessionId === sessionId"
              title="删除历史会话"
              aria-label="删除历史会话"
              @click.stop="deleteHistorySession(s.sessionId)"
            >
              <svg viewBox="0 0 24 24" width="16" height="16">
                <path :d="mdiDeleteOutline" fill="currentColor" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <main
        ref="listEl"
        class="agent-messages"
        :class="{ 'has-content': messages.length > 0, 'is-settling': !listSettled }"
      >
        <div class="agent-messages__content">
          <div v-if="!messages.length" class="agent-empty">
            <div class="agent-empty__mark">
              <svg viewBox="0 0 24 24" width="28" height="28"><path :d="mdiCreationOutline" fill="currentColor" /></svg>
            </div>
            <div class="agent-empty__title">今天想处理什么？</div>
            <div class="agent-empty__subtitle">站点、订阅、下载、整理任务，都可以直接问我。</div>
          </div>

          <div
            v-for="m in messages"
            :key="m.id"
            class="agent-message"
            :class="`agent-message--${m.role}`"
          >
            <div class="agent-message__meta">
              <svg v-if="m.role === 'user'" viewBox="0 0 24 24" width="16" height="16">
                <path :d="mdiAccountCircleOutline" fill="currentColor" />
              </svg>
              <svg v-else viewBox="0 0 24 24" width="16" height="16">
                <path :d="mdiRobotOutline" fill="currentColor" />
              </svg>
              <span>{{ m.role === 'user' ? '我' : '助手' }}</span>
            </div>

            <div v-if="m.tools.length" class="agent-tools">
              <div v-for="t in m.tools" :key="t.id" class="agent-tool">
                <span class="agent-tool__dot" :class="`is-${t.status}`" />
                <span>{{ t.message }}</span>
              </div>
            </div>

            <div
              v-if="m.content"
              class="agent-message__bubble markdown-body"
              :class="{ 'is-error': m.status === 'error' }"
              v-html="renderMarkdown(m.content)"
            />

            <div v-if="m.choices?.length" class="agent-choices">
              <div v-for="choice in m.choices" :key="choice.id" class="agent-choice">
                <div class="agent-choice__bubble">
                  <div v-if="choice.title" class="agent-choice__title">{{ choice.title }}</div>
                  <div
                    v-if="choice.prompt"
                    class="agent-choice__prompt markdown-body"
                    v-html="renderMarkdown(choice.prompt)"
                  />
                  <div v-if="choice.status === 'selected'" class="agent-choice__selected">
                    <span>已选择：{{ choice.selected_label || choice.selected_description }}</span>
                  </div>
                  <div v-else-if="choice.status === 'expired'" class="agent-choice__selected is-expired">
                    <span>该选择已失效，请重新发起选择</span>
                  </div>
                </div>
                <!-- 选择按钮位于气泡外，按 button_rows 分行，仅 pending 状态可点击。 -->
                <div class="agent-choice__buttons">
                  <div
                    v-for="(row, rowIndex) in getChoiceButtonRows(choice)"
                    :key="`${choice.id}-row-${rowIndex}`"
                    class="agent-choice__button-row"
                  >
                    <button
                      v-for="btn in row"
                      :key="btn.callback_data"
                      type="button"
                      class="agent-choice__button"
                      :disabled="sending || recording || choice.status !== 'pending'"
                      @click="handleChoiceClick(m, choice, btn)"
                    >
                      <span class="agent-choice__button-label">{{ btn.label }}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div v-if="m.attachments?.length" class="agent-attachments">
              <div
                v-for="(att, idx) in m.attachments"
                :key="`${m.id}-att-${idx}`"
                class="agent-attachment"
                :class="`agent-attachment--${att.kind}`"
              >
                <img
                  v-if="att.kind === 'image'"
                  class="agent-attachment__image"
                  :src="mediaUrl(att.url)"
                  :alt="att.name || 'image'"
                  loading="lazy"
                />
                <template v-else-if="att.kind === 'audio'">
                  <div class="agent-attachment__meta">
                    <svg viewBox="0 0 24 24" width="16" height="16"><path :d="mdiVolumeHigh" fill="currentColor" /></svg>
                    <span>{{ att.name || '语音' }}</span>
                  </div>
                  <audio class="agent-attachment__audio" controls :src="mediaUrl(att.url)" />
                </template>
                <template v-else>
                  <div class="agent-attachment__file">
                    <svg viewBox="0 0 24 24" width="18" height="18"><path :d="mdiFileOutline" fill="currentColor" /></svg>
                    <div class="agent-attachment__file-text">
                      <span>{{ att.name || '附件' }}</span>
                      <small>{{ att.mime_type || formatAttachmentSize(att.size) }}</small>
                    </div>
                    <a
                      class="agent-attachment__download"
                      :href="mediaUrl(att.download_url || att.url)"
                      :download="att.name || 'attachment'"
                      target="_blank"
                      rel="noopener noreferrer"
                      title="下载"
                    >
                      <svg viewBox="0 0 24 24" width="16" height="16"><path :d="mdiDownload" fill="currentColor" /></svg>
                    </a>
                  </div>
                </template>
              </div>
            </div>

            <div
              v-if="m.status === 'streaming' && !m.content && !m.tools.length && !m.attachments?.length && !m.choices?.length"
              class="agent-typing"
              aria-label="思考中"
            >
              <span /><span /><span />
            </div>
          </div>
        </div>
      </main>

      <footer class="agent-composer">
        <div v-if="errorTip" class="agent-alert">{{ errorTip }}</div>

        <div v-if="pendingAttachments.length" class="agent-pending">
          <div v-for="item in pendingAttachments" :key="item.id" class="agent-pending-item">
            <img
              v-if="item.kind === 'image' && item.preview_url"
              class="agent-pending-item__preview"
              :src="item.preview_url"
              :alt="item.name"
            />
            <svg v-else-if="item.kind === 'audio'" viewBox="0 0 24 24" width="18" height="18">
              <path :d="mdiVolumeHigh" fill="currentColor" />
            </svg>
            <svg v-else viewBox="0 0 24 24" width="18" height="18">
              <path :d="mdiFileOutline" fill="currentColor" />
            </svg>
            <div class="agent-pending-item__text">
              <span>{{ item.name }}</span>
              <small>{{ formatAttachmentSize(item.size) || item.mime_type }}</small>
            </div>
            <button
              type="button"
              class="agent-pending-item__remove"
              :disabled="sending"
              title="移除附件"
              @click="removePendingAttachment(item.id)"
            >
              <svg viewBox="0 0 24 24" width="16" height="16"><path :d="mdiClose" fill="currentColor" /></svg>
            </button>
          </div>
        </div>

        <div v-if="showQuickCommandMenu" class="agent-command-menu agent-command-menu--quick">
          <div class="agent-command-menu__scroll">
            <div class="agent-command-menu__tip">系统可用斜杠命令，点选后填入输入框</div>
            <div v-for="group in quickCommandGroups" :key="group.title" class="agent-command-group">
              <div class="agent-command-group__title">{{ group.title }}</div>
              <button
                v-for="command in group.commands"
                :key="command.command"
                type="button"
                class="agent-command"
                :disabled="sending || recording"
                @click="selectQuickCommand(command)"
              >
                <span class="agent-command__name">{{ command.command }}</span>
                <span class="agent-command__desc">{{ command.description }}</span>
              </button>
            </div>
          </div>
        </div>

        <div v-else-if="showSlashCommandMenu" class="agent-command-menu">
          <div class="agent-command-menu__scroll">
            <button
              v-for="command in filteredSlashCommands"
              :key="command.command"
              type="button"
              class="agent-command"
              @click="selectSlashCommand(command)"
            >
              <span class="agent-command__name">{{ command.command }}</span>
              <span class="agent-command__desc">{{ command.description }}</span>
            </button>
            <div v-if="slashCommandsLoading" class="agent-command is-loading">正在加载命令…</div>
          </div>
        </div>

        <div class="agent-input">
          <button
            type="button"
            class="agent-surface-btn agent-attach-btn"
            :disabled="sending || recording"
            title="选择图片或文件"
            aria-label="选择图片或文件"
            @click="openFilePicker"
          >
            <svg viewBox="0 0 24 24" width="18" height="18"><path :d="mdiPlus" fill="currentColor" /></svg>
          </button>
          <textarea
            ref="inputRef"
            v-model="input"
            class="agent-textarea"
            rows="1"
            :disabled="sending || recording"
            :placeholder="inputPlaceholder"
            @input="handleInputChange"
            @keydown="onKeydown"
          />
          <div class="agent-input-actions">
            <button
              type="button"
              class="agent-surface-btn agent-mic-btn"
              :class="{ 'is-recording': recording }"
              :disabled="!recording && !canRecord"
              :title="recording ? `停止录音（${recordingTimeText}）` : '录制语音'"
              :aria-label="recording ? `停止录音（${recordingTimeText}）` : '录制语音'"
              @click="toggleVoiceRecording"
            >
              <svg v-if="recording" viewBox="0 0 24 24" width="18" height="18">
                <path :d="mdiStopCircleOutline" fill="currentColor" />
              </svg>
              <svg v-else viewBox="0 0 24 24" width="18" height="18">
                <path :d="mdiMicrophoneOutline" fill="currentColor" />
              </svg>
            </button>
            <button
              type="button"
              class="agent-surface-btn agent-quick-btn"
              :class="{ 'is-active': showQuickCommands }"
              :disabled="sending || recording"
              title="快捷命令"
              aria-label="快捷命令"
              @click="toggleQuickCommands"
            >
              <svg viewBox="0 0 24 24" width="18" height="18"><path :d="mdiSlashForward" fill="currentColor" /></svg>
            </button>
            <button
              type="button"
              class="agent-surface-btn agent-send-btn"
              :class="{ 'is-stop': sending }"
              :disabled="!sending && !canSend"
              :title="sending ? '停止生成' : '发送'"
              aria-label="发送"
              @click="sending ? stopStream() : send()"
            >
              <svg v-if="sending" viewBox="0 0 24 24" width="17" height="17"><path :d="mdiStop" fill="currentColor" /></svg>
              <svg v-else viewBox="0 0 24 24" width="17" height="17"><path :d="mdiSend" fill="currentColor" /></svg>
            </button>
          </div>
        </div>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import MarkdownIt from 'markdown-it'
import mila from 'markdown-it-link-attributes'
import {
  mdiAccountCircleOutline,
  mdiClose,
  mdiCreationOutline,
  mdiDeleteOutline,
  mdiDownload,
  mdiFileOutline,
  mdiHistory,
  mdiSlashForward,
  mdiMessagePlusOutline,
  mdiMicrophoneOutline,
  mdiPlus,
  mdiRobotOutline,
  mdiSend,
  mdiStop,
  mdiStopCircleOutline,
  mdiVolumeHigh,
} from '@mdi/js'
import {
  createAgentSessionId,
  createId,
  deleteAgentSession,
  fetchAgentCapability,
  formatAttachmentSize,
  getAgentSession,
  getChoiceButtonRows,
  getFileKind,
  listAgentCommands,
  listAgentSessions,
  loadAgentLocalHistory,
  loadAgentPersistedState,
  mergeAgentHistorySessions,
  normalizeChoiceCard,
  postAgentChoiceCallback,
  prepareAgentAttachments,
  resolveAgentMediaUrl,
  saveAgentLocalHistory,
  saveAgentPersistedState,
  stopAgentSession,
  streamAgentChat,
  upsertAgentLocalHistorySession,
  type AgentChatMessage,
  type AgentChoiceButton,
  type AgentChoiceCard,
  type AgentChoiceSelection,
  type AgentMessageAttachment,
  type AgentPendingAttachment,
  type AgentSessionItem,
  type AgentSlashCommand,
  type AgentStreamEvent,
} from '../services/agent'
import {
  consumePickedPageFiles,
  requestFilesFromActivePage,
  type PickedPageFile,
} from '../core/page-file-picker'

const md = new MarkdownIt({
  html: false,
  breaks: true,
  linkify: true,
  typographer: true,
})
// 扩展特权页仅允许渲染安全的标准外链与站内锚点，阻断 data:/javascript:/blob:/file: 协议
md.validateLink = (rawUrl: string): boolean => {
  const trimmed = (rawUrl || '').trim()
  if (!trimmed) return false
  if (trimmed.startsWith('#') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return true
  }
  return /^(?:https?:|mailto:)/i.test(trimmed)
}
md.use(mila, {
  attrs: {
    target: '_blank',
    rel: 'noopener noreferrer',
  },
})

const capability = reactive({ ready: false, enabled: false, message: '' })
const sessions = ref<AgentSessionItem[]>([])
const historyLoading = ref(false)
const showHistory = ref(false)
const messages = ref<AgentChatMessage[]>([])
const sessionId = ref<string | null>(null)
const input = ref('')
const sending = ref(false)
const recording = ref(false)
const recordingStartedAt = ref(0)
const recordingDuration = ref(0)
const errorTip = ref('')
const listEl = ref<HTMLElement | null>(null)
const inputRef = ref<HTMLTextAreaElement | null>(null)
const pendingAttachments = ref<AgentPendingAttachment[]>([])
const slashCommands = ref<AgentSlashCommand[]>([])
const slashCommandsLoading = ref(false)
const slashCommandsLoaded = ref(false)
const showQuickCommands = ref(false)
const mediaUrlCache = reactive<Record<string, string>>({})
const localHistorySessions = ref<AgentSessionItem[]>([])
/** 恢复/切换会话时先隐藏列表，滚到底后再显示，避免顶→底闪烁 */
const listSettled = ref(true)

let streamPersistTimer: number | null = null

/** 智能助手可用的斜杠快捷命令目录。 */
const quickCommandGroups = [
  {
    title: '站点管理',
    commands: [
      { command: '/cookiecloud', description: '同步站点' },
      { command: '/sites', description: '管理站点' },
      { command: '/site_signin', description: '站点签到' },
    ],
  },
  {
    title: '订阅管理',
    commands: [{ command: '/subscribes', description: '管理订阅' }],
  },
  {
    title: '下载与整理',
    commands: [
      { command: '/downloading', description: '正在下载' },
      { command: '/transfer', description: '下载文件整理' },
      { command: '/redo', description: '手动整理' },
    ],
  },
  {
    title: '系统管理',
    commands: [
      { command: '/clear_cache', description: '清理缓存' },
      { command: '/restart', description: '重启系统' },
      { command: '/version', description: '当前版本' },
      { command: '/clear_session', description: '清除会话' },
      { command: '/stop_agent', description: '停止推理' },
      { command: '/mediaserver_sync', description: '同步媒体服务器' },
    ],
  },
  {
    title: '智能体',
    commands: [
      { command: '/session_status', description: '会话状态' },
      { command: '/skills', description: '管理技能' },
    ],
  },
  {
    title: '插件命令',
    commands: [
      { command: '/get_monitored_downloads', description: '插件实时下载量' },
      { command: '/plugin_update', description: '插件更新' },
    ],
  },
] as const

let abortController: AbortController | null = null
let mediaRecorder: MediaRecorder | null = null
let mediaRecorderStream: MediaStream | null = null
let recordingTimer: number | null = null
let recordingChunks: Blob[] = []

const canSend = computed(
  () =>
    (input.value.trim().length > 0 || pendingAttachments.value.length > 0) &&
    !sending.value &&
    !recording.value &&
    capability.enabled,
)
const canRecord = computed(() => !sending.value && !recording.value && capability.enabled)
const inputPlaceholder = computed(() =>
  sending.value ? '智能体正在处理，请稍候...' : '询问 MoviePilot，输入 / 使用命令',
)
const statusText = computed(() => {
  if (recording.value) return `录音中 ${recordingTimeText.value}`
  if (sending.value) return '思考中…'
  return '随时待命'
})
const recordingTimeText = computed(() => {
  const seconds = Math.max(0, recordingDuration.value)
  const minutes = Math.floor(seconds / 60)
  const remainSeconds = seconds % 60
  return `${minutes}:${String(remainSeconds).padStart(2, '0')}`
})
const slashCommandQuery = computed(() => {
  const text = input.value.trimStart()
  if (!text.startsWith('/')) return ''
  return text.slice(1).toLowerCase()
})
const filteredSlashCommands = computed(() => {
  const query = slashCommandQuery.value
  if (!query) return slashCommands.value
  return slashCommands.value.filter((command) => {
    const haystack = `${command.command} ${command.description} ${command.category || ''}`.toLowerCase()
    return haystack.includes(query)
  })
})
const showSlashCommandMenu = computed(
  () =>
    !showQuickCommands.value &&
    input.value.trimStart().startsWith('/') &&
    !sending.value &&
    !recording.value &&
    (filteredSlashCommands.value.length > 0 || slashCommandsLoading.value),
)
const showQuickCommandMenu = computed(
  () => showQuickCommands.value && !sending.value && !recording.value,
)

function mediaUrl(url?: string): string {
  if (!url) return ''
  if (/^(https?:|data:|blob:)/i.test(url)) return url
  if (mediaUrlCache[url]) return mediaUrlCache[url]
  void resolveAgentMediaUrl(url).then((resolved) => {
    mediaUrlCache[url] = resolved || url
  })
  return mediaUrlCache[url] || url
}

function renderMarkdown(value: string): string {
  if (!value) return ''
  try {
    return md.render(value)
  } catch {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br>')
  }
}

function formatTime(ts: number): string {
  try {
    const d = new Date(ts)
    const now = new Date()
    const sameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    if (sameDay) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    return d.toLocaleString([], { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

function scrollToBottom(): void {
  const el = listEl.value
  if (!el) return
  // 瞬时定位，禁用平滑滚动，避免恢复会话时动画闪烁
  el.scrollTo({ top: el.scrollHeight, behavior: 'auto' })
}

/** 批量灌入历史消息后：隐藏 → 布局 → 滚底 → 再显示 */
async function settleListAtBottom(): Promise<void> {
  listSettled.value = false
  await nextTick()
  scrollToBottom()
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      scrollToBottom()
      requestAnimationFrame(() => {
        scrollToBottom()
        listSettled.value = true
        resolve()
      })
    })
  })
}

function syncInputHeight(): void {
  const el = inputRef.value
  if (!el) return
  el.style.height = 'auto'
  const next = Math.min(Math.max(el.scrollHeight, 24), 120)
  el.style.height = `${next}px`
  // 仅多行时允许纵向滚动，避免单行右侧滚动条看起来像分割线
  el.classList.toggle('is-expanded', next > 28)
}

function ensureSessionId(): string {
  if (!sessionId.value) sessionId.value = createAgentSessionId()
  return sessionId.value
}

function clearStreamPersistTimer(): void {
  if (streamPersistTimer === null) return
  window.clearTimeout(streamPersistTimer)
  streamPersistTimer = null
}

/** 持久化当前会话状态和本地历史。 */
async function persistState(options: { syncHistory?: boolean } = {}): Promise<void> {
  const { syncHistory = true } = options
  const sid = sessionId.value
  if (!sid) return
  try {
    await saveAgentPersistedState(sid, messages.value)
  } catch {
    /* 当前会话状态保存失败时不中断消息交互。 */
  }
  if (syncHistory && messages.value.length) {
    try {
      localHistorySessions.value = await upsertAgentLocalHistorySession(
        sid,
        messages.value,
        localHistorySessions.value,
      )
    } catch {
      /* 本地历史更新失败时保留当前页面消息。 */
    }
  }
}

function schedulePersistState(delay = 400): void {
  clearStreamPersistTimer()
  streamPersistTimer = window.setTimeout(() => {
    streamPersistTimer = null
    void persistState()
  }, delay)
}

/** 页面挂载时恢复本地历史和当前会话状态。 */
async function restoreLocalAgentState(): Promise<void> {
  localHistorySessions.value = await loadAgentLocalHistory()
  const state = await loadAgentPersistedState()
  if (state?.sessionId) {
    sessionId.value = state.sessionId
    const restored = state.messages || []
    if (restored.length) listSettled.value = false
    messages.value = restored
    if (messages.value.length) {
      localHistorySessions.value = await upsertAgentLocalHistorySession(
        state.sessionId,
        messages.value,
        localHistorySessions.value,
      )
    }
    return
  }
  const latest = localHistorySessions.value[0]
  if (latest?.messages?.length) {
    sessionId.value = latest.sessionId
    listSettled.value = false
    messages.value = latest.messages
    return
  }
  sessionId.value = createAgentSessionId()
  listSettled.value = true
}

function addMessage(
  role: AgentChatMessage['role'],
  content: string,
  status: AgentChatMessage['status'] = 'done',
  attachments: AgentMessageAttachment[] = [],
  choiceSelection?: AgentChoiceSelection,
): AgentChatMessage {
  ensureSessionId()
  const msg: AgentChatMessage = {
    id: createId(role),
    role,
    content,
    status,
    tools: [],
    attachments: [...attachments],
    choices: [],
    choice_selection: choiceSelection,
    createdAt: Date.now(),
  }
  messages.value.push(msg)
  void nextTick(scrollToBottom)
  if (status !== 'streaming') schedulePersistState()
  else schedulePersistState(1000)
  return msg
}

function isEmptyAssistantMessage(message: AgentChatMessage): boolean {
  return (
    message.role === 'assistant' &&
    !message.content &&
    !message.attachments.length &&
    !message.choices.length &&
    !message.tools.length
  )
}

function getChoiceButtonSelectionText(button: AgentChoiceButton): string {
  return button.label || button.description || button.callback_data
}

function buildChoiceSelection(choice: AgentChoiceCard, button: AgentChoiceButton): AgentChoiceSelection {
  return {
    choice_id: choice.id,
    title: choice.title,
    prompt: choice.prompt,
    buttons: [...choice.buttons],
    button_rows: getChoiceButtonRows(choice).map((row) => [...row]),
    selected_label: button.label,
    selected_value: button.callback_data,
    selected_description: getChoiceButtonSelectionText(button),
  }
}

function markChoiceSelected(
  choice: AgentChoiceCard,
  button: AgentChoiceButton,
  selection?: AgentChoiceSelection,
): void {
  choice.status = 'selected'
  choice.selected_label = selection?.selected_label || button.label
  choice.selected_value = selection?.selected_value || button.callback_data
  choice.selected_description = selection?.selected_description || getChoiceButtonSelectionText(button)
}

async function checkCapability(): Promise<void> {
  const cap = await fetchAgentCapability()
  capability.enabled = cap.enabled
  capability.message = cap.message || ''
  capability.ready = true
}

async function refreshHistory(): Promise<void> {
  showHistory.value = !showHistory.value
  if (!showHistory.value) return
  historyLoading.value = true
  try {
    // 先展示本地历史（含消息快照），再合并服务端列表
    localHistorySessions.value = await loadAgentLocalHistory()
    sessions.value = [...localHistorySessions.value]
    try {
      const remote = await listAgentSessions(1, 40)
      sessions.value = mergeAgentHistorySessions(remote, localHistorySessions.value)
      localHistorySessions.value = await saveAgentLocalHistory(sessions.value)
    } catch {
      // 服务端失败时保留本地历史
    }
  } catch (e) {
    errorTip.value = String((e as Error)?.message || e)
  } finally {
    historyLoading.value = false
  }
}

function clearPendingAttachments(): void {
  pendingAttachments.value.forEach((item) => {
    if (item.preview_url) URL.revokeObjectURL(item.preview_url)
  })
  pendingAttachments.value = []
}

function startNewSession(): void {
  stopStream()
  cancelVoiceRecording()
  // 切新会话前落盘当前会话历史
  void persistState()
  sessionId.value = createAgentSessionId()
  messages.value = []
  showHistory.value = false
  showQuickCommands.value = false
  errorTip.value = ''
  input.value = ''
  clearPendingAttachments()
  void saveAgentPersistedState(sessionId.value, [])
  void nextTick(syncInputHeight)
}

async function openSession(id: string): Promise<void> {
  stopStream()
  cancelVoiceRecording()
  errorTip.value = ''
  showQuickCommands.value = false
  clearPendingAttachments()
  void persistState()
  try {
    // 优先本地快照，避免无网/接口慢时空白
    const local = localHistorySessions.value.find((s) => s.sessionId === id)
      || sessions.value.find((s) => s.sessionId === id)
    if (local?.messages?.length) {
      listSettled.value = false
      sessionId.value = local.sessionId
      messages.value = local.messages
      showHistory.value = false
      await persistState({ syncHistory: false })
      await settleListAtBottom()
    }
    try {
      const detail = await getAgentSession(id)
      sessionId.value = detail.sessionId
      // 服务端有消息则覆盖；空详情保留本地快照
      if (detail.messages.length || !messages.value.length) {
        const sameLength = detail.messages.length === messages.value.length
        const sameTail =
          sameLength &&
          (!detail.messages.length ||
            detail.messages[detail.messages.length - 1]?.id ===
              messages.value[messages.value.length - 1]?.id)
        if (!sameTail) {
          listSettled.value = false
          messages.value = detail.messages
          await settleListAtBottom()
        } else if (detail.messages.length) {
          messages.value = detail.messages
        }
      }
      showHistory.value = false
      await persistState()
      if (!listSettled.value) await settleListAtBottom()
    } catch (e) {
      listSettled.value = true
      if (!messages.value.length) {
        errorTip.value = String((e as Error)?.message || e)
      }
    }
  } catch (e) {
    listSettled.value = true
    errorTip.value = String((e as Error)?.message || e)
  }
}

/** 删除历史会话；删当前会话时切到新会话 */
async function deleteHistorySession(targetSessionId: string): Promise<void> {
  if (!targetSessionId) return
  if (sending.value && targetSessionId === sessionId.value) return

  try {
    await deleteAgentSession(targetSessionId)
  } catch {
    // 接口失败时仍清理本地列表，避免坏记录一直占位
  } finally {
    sessions.value = sessions.value.filter((item) => item.sessionId !== targetSessionId)
    localHistorySessions.value = localHistorySessions.value.filter((item) => item.sessionId !== targetSessionId)
    void saveAgentLocalHistory(localHistorySessions.value)
  }

  if (targetSessionId === sessionId.value) startNewSession()
}

function applyMessageUpdate(event: AgentStreamEvent): boolean {
  const target = event.target_message
  const targetId = String(target?.id || event.message_id || '')
  if (!targetId) return false
  const message = messages.value.find((item) => item.id === targetId)
  if (!message || message.role !== 'assistant') return false
  if (typeof target?.content === 'string') message.content = target.content
  if (Array.isArray(target?.attachments)) message.attachments = target.attachments
  if (Array.isArray(target?.tools)) message.tools = target.tools
  if (Array.isArray(target?.choices)) {
    message.choices = target.choices.map(normalizeChoiceCard).filter(Boolean) as AgentChoiceCard[]
  }
  if (target?.status === 'done' || target?.status === 'error' || target?.status === 'streaming') {
    message.status = target.status
  }
  schedulePersistState(200)
  return true
}

function applyStreamEvent(event: AgentStreamEvent, assistant: AgentChatMessage): void {
  switch (event.type) {
    case 'start':
      if (event.session_id) sessionId.value = event.session_id
      if (event.assistant_message_id) assistant.id = event.assistant_message_id
      break
    case 'delta':
      assistant.content += event.content || ''
      break
    case 'tool': {
      const toolId = String(event.id || event.tool_call_id || '').trim()
      const eventStatus = String(event.status || 'running').toLowerCase()
      const existing = toolId ? assistant.tools.find((t) => t.id === toolId) : undefined
      if (eventStatus !== 'running') {
        if (existing) {
          existing.status = 'done'
        } else {
          assistant.tools.forEach((t) => {
            if (t.status === 'running') t.status = 'done'
          })
        }
        break
      }
      if (existing) {
        existing.message =
          event.message || event.message_i18n || event.tool_name || existing.message
        break
      }
      assistant.tools.forEach((t) => {
        if (t.status === 'running') t.status = 'done'
      })
      assistant.tools.push({
        id: toolId || createId('tool'),
        message: event.message || event.message_i18n || event.tool_name || '工具调用',
        status: 'running',
      })
      break
    }
    case 'attachment':
      if (event.attachment?.url || event.attachment?.download_url) {
        assistant.attachments.push({
          kind: (event.attachment.kind as AgentMessageAttachment['kind']) || 'file',
          url: event.attachment.url || event.attachment.download_url || '',
          download_url: event.attachment.download_url || event.attachment.url,
          name: event.attachment.name,
          mime_type: event.attachment.mime_type,
          size: event.attachment.size,
        })
      }
      break
    case 'choice': {
      const card = normalizeChoiceCard({
        ...event.choice,
        prompt: event.choice?.prompt || event.choice?.text || event.choice?.message || '',
        status: 'pending',
      })
      if (card) assistant.choices.push(card)
      break
    }
    case 'message_update':
      applyMessageUpdate(event)
      break
    case 'done':
      if (assistant.status !== 'error') assistant.status = 'done'
      assistant.tools.forEach((t) => {
        t.status = 'done'
      })
      schedulePersistState(200)
      break
    case 'error':
      assistant.status = 'error'
      assistant.content ||= event.message_i18n || event.message || '出错了'
      assistant.tools.forEach((t) => {
        t.status = 'done'
      })
      schedulePersistState(200)
      break
    default:
      break
  }
  if (event.type === 'delta' || event.type === 'choice' || event.type === 'attachment' || event.type === 'tool') {
    schedulePersistState(1000)
  }
  void nextTick(scrollToBottom)
}

async function handleChoiceClick(
  message: AgentChatMessage,
  choice: AgentChoiceCard,
  button: AgentChoiceButton,
): Promise<void> {
  if (sending.value || recording.value || choice.status !== 'pending') return
  sending.value = true
  errorTip.value = ''
  let assistant: AgentChatMessage | null = null
  try {
    const result = await postAgentChoiceCallback({
      session_id: sessionId.value,
      callback_data: button.callback_data,
      original_message_id: message.id,
      original_chat_id: sessionId.value,
    })
    const agentMessage = String(result.message || '')
    const choiceSelection = buildChoiceSelection(choice, button)
    choiceSelection.selected_description =
      String(result.display_message || '') || getChoiceButtonSelectionText(button)
    if (result.feedback && typeof result.feedback === 'object') {
      const fb = result.feedback as Record<string, unknown>
      choiceSelection.selected_label = String(fb.selected_label || choiceSelection.selected_label || button.label)
      choiceSelection.selected_value = String(fb.selected_value || choiceSelection.selected_value || button.callback_data)
    }
    markChoiceSelected(choice, button, choiceSelection)
    await persistState()

    // 无后续流时仅更新选择状态
    if (!agentMessage && !result.traditional) {
      return
    }

    abortController = new AbortController()
    assistant = addMessage('assistant', '', 'streaming')
    await streamAgentChat(
      {
        text: agentMessage || choiceSelection.selected_value || button.callback_data,
        display_text: choiceSelection.selected_label || choiceSelection.selected_description,
        session_id: sessionId.value,
        choice_selection: choiceSelection,
        original_message_id: String(result.original_message_id || message.id),
        original_chat_id: String(result.original_chat_id || sessionId.value || '') || null,
        echo_user: false,
      },
      {
        signal: abortController.signal,
        onEvent: (ev) => applyStreamEvent(ev, assistant!),
      },
    )
    if (assistant.status === 'streaming') {
      assistant.status = 'done'
      assistant.tools.forEach((t) => {
        t.status = 'done'
      })
    }
    if (isEmptyAssistantMessage(assistant)) {
      messages.value = messages.value.filter((m) => m.id !== assistant!.id)
    }
    await persistState()
  } catch (e) {
    choice.status = 'expired'
    const msg = String((e as Error)?.message || e || '该选择已失效，请重新发起选择')
    errorTip.value = msg
    if (assistant) {
      assistant.status = 'error'
      assistant.content = msg
    }
    await persistState()
  } finally {
    abortController = null
    sending.value = false
    void nextTick(scrollToBottom)
  }
}

function stopStream(): void {
  try {
    abortController?.abort()
  } catch {
    /* 中止控制器可能已结束，继续清理本地流状态。 */
  }
  abortController = null
  if (sessionId.value) void stopAgentSession(sessionId.value)
  sending.value = false
  const last = messages.value[messages.value.length - 1]
  if (last?.status === 'streaming') {
    last.status = 'done'
    last.tools.forEach((t) => {
      t.status = 'done'
    })
  }
}

async function openFilePicker(): Promise<void> {
  const files = await requestFilesFromActivePage({
    action: 'agent:attachments',
    view: 'agent',
    accept: '*/*',
    multiple: true,
    title: '选择要添加的图片或文件',
  })
  addPickedAttachments(files)
}

function addPickedAttachments(picked: PickedPageFile[]): void {
  const next = picked.map((item) => {
    const file = new File([item.bytes], item.name, { type: item.type })
    const kind = getFileKind(file)
    return {
      id: createId('attachment'),
      file,
      kind,
      name: file.name,
      mime_type: file.type || 'application/octet-stream',
      size: file.size,
      preview_url: kind === 'image' ? URL.createObjectURL(file) : undefined,
    } satisfies AgentPendingAttachment
  })
  pendingAttachments.value.push(...next)
}

function removePendingAttachment(id: string): void {
  const item = pendingAttachments.value.find((x) => x.id === id)
  if (item?.preview_url) URL.revokeObjectURL(item.preview_url)
  pendingAttachments.value = pendingAttachments.value.filter((x) => x.id !== id)
}

async function loadSlashCommands(): Promise<void> {
  if (slashCommandsLoaded.value || slashCommandsLoading.value) return
  slashCommandsLoading.value = true
  try {
    slashCommands.value = await listAgentCommands()
    slashCommandsLoaded.value = true
  } catch (e) {
    errorTip.value = String((e as Error)?.message || e || '命令列表加载失败')
  } finally {
    slashCommandsLoading.value = false
  }
}

function selectSlashCommand(command: AgentSlashCommand): void {
  showQuickCommands.value = false
  input.value = `${command.command} `
  void nextTick(() => {
    syncInputHeight()
    inputRef.value?.focus()
  })
}

function selectQuickCommand(command: { command: string; description: string }): void {
  showQuickCommands.value = false
  input.value = `${command.command} `
  void nextTick(() => {
    syncInputHeight()
    inputRef.value?.focus()
  })
}

function toggleQuickCommands(): void {
  if (sending.value || recording.value) return
  showQuickCommands.value = !showQuickCommands.value
  if (showQuickCommands.value) {
    // 打开快捷面板时收起输入联想，避免两层菜单叠加
    void loadSlashCommands()
  }
}

function handleInputChange(): void {
  syncInputHeight()
  if (showQuickCommands.value && input.value.trim()) {
    // 开始键入后关闭快捷面板，改走 / 联想
    showQuickCommands.value = false
  }
  if (input.value.trimStart().startsWith('/')) void loadSlashCommands()
}

function getRecorderMimeType(): string {
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || ''
}

function getRecordingFileExtension(mimeType: string): string {
  if (mimeType.includes('mp4')) return 'm4a'
  if (mimeType.includes('ogg')) return 'ogg'
  return 'webm'
}

function stopRecordingStream(): void {
  mediaRecorderStream?.getTracks().forEach((track) => track.stop())
  mediaRecorderStream = null
}

function clearRecordingTimer(): void {
  if (recordingTimer === null) return
  window.clearInterval(recordingTimer)
  recordingTimer = null
}

function finishRecordingState(): void {
  recording.value = false
  recordingStartedAt.value = 0
  recordingDuration.value = 0
  mediaRecorder = null
  clearRecordingTimer()
  stopRecordingStream()
}

async function startVoiceRecording(): Promise<void> {
  if (!canRecord.value) return
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    errorTip.value = '当前浏览器不支持录音'
    return
  }
  try {
    errorTip.value = ''
    recordingChunks = []
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const mimeType = getRecorderMimeType()
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
    mediaRecorderStream = stream
    mediaRecorder = recorder
    recording.value = true
    recordingStartedAt.value = Date.now()
    recordingDuration.value = 0
    recordingTimer = window.setInterval(() => {
      recordingDuration.value = Math.floor((Date.now() - recordingStartedAt.value) / 1000)
    }, 500)
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) recordingChunks.push(event.data)
    }
    recorder.onstop = () => {
      const recordedMimeType = recorder.mimeType || mimeType || 'audio/webm'
      const audioBlob = new Blob(recordingChunks, { type: recordedMimeType })
      const extension = getRecordingFileExtension(recordedMimeType)
      const file = new File([audioBlob], `voice-${Date.now()}.${extension}`, { type: recordedMimeType })
      finishRecordingState()
      recordingChunks = []
      if (audioBlob.size <= 0) {
        errorTip.value = '录音失败，请重试'
        return
      }
      pendingAttachments.value.push({
        id: createId('recording'),
        file,
        kind: 'audio',
        name: file.name,
        mime_type: recordedMimeType,
        size: file.size,
      })
      void send()
    }
    recorder.onerror = () => {
      finishRecordingState()
      recordingChunks = []
      errorTip.value = '录音失败，请重试'
    }
    recorder.start()
  } catch (e) {
    finishRecordingState()
    recordingChunks = []
    errorTip.value = String((e as Error)?.message || e || '无法访问麦克风，请检查浏览器权限')
  }
}

function stopVoiceRecording(): void {
  if (!mediaRecorder || mediaRecorder.state === 'inactive') {
    finishRecordingState()
    return
  }
  mediaRecorder.stop()
}

function cancelVoiceRecording(): void {
  if (mediaRecorder) {
    mediaRecorder.ondataavailable = null
    mediaRecorder.onstop = null
    mediaRecorder.onerror = null
    if (mediaRecorder.state !== 'inactive') mediaRecorder.stop()
  }
  mediaRecorder = null
  recordingChunks = []
  finishRecordingState()
}

function toggleVoiceRecording(): void {
  if (recording.value) {
    stopVoiceRecording()
    return
  }
  void startVoiceRecording()
}

async function send(): Promise<void> {
  const text = input.value.trim()
  const attachments = [...pendingAttachments.value]
  if ((!text && !attachments.length) || sending.value || recording.value) return

  errorTip.value = ''
  showQuickCommands.value = false
  input.value = ''
  clearPendingAttachments()
  void nextTick(syncInputHeight)
  ensureSessionId()

  sending.value = true
  abortController = new AbortController()
  let assistant: AgentChatMessage | null = null
  try {
    const prepared = await prepareAgentAttachments(attachments, sessionId.value)
    const userLabel =
      text ||
      (prepared.userAttachments[0]?.name ? `[附件] ${prepared.userAttachments[0].name}` : '')
    addMessage('user', userLabel, 'done', prepared.userAttachments)
    assistant = addMessage('assistant', '', 'streaming')
    await streamAgentChat(
      {
        text,
        display_text: text,
        session_id: sessionId.value,
        images: prepared.images,
        files: prepared.files,
        audio_refs: prepared.audioRefs,
        echo_user: true,
      },
      {
        signal: abortController.signal,
        onEvent: (ev) => applyStreamEvent(ev, assistant!),
      },
    )
    if (assistant.status === 'streaming') {
      assistant.status = 'done'
      assistant.tools.forEach((t) => {
        t.status = 'done'
      })
    }
    // 仅无文本/附件/选择卡/工具时清理占位消息；/skills 等命令主要靠 choice 输出
    if (isEmptyAssistantMessage(assistant) && assistant.status !== 'error') {
      messages.value = messages.value.filter((m) => m.id !== assistant!.id)
    }
    try {
      sessions.value = await listAgentSessions(1, 40)
    } catch {
      /* 远端历史刷新失败时保留当前会话与本地历史。 */
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') {
      if (assistant) assistant.status = 'done'
    } else {
      const msg = String((e as Error)?.message || e || '请求失败')
      if (assistant) {
        assistant.status = 'error'
        assistant.content = msg
      } else {
        addMessage('assistant', msg, 'error')
      }
      errorTip.value = msg
    }
  } finally {
    abortController = null
    sending.value = false
    clearStreamPersistTimer()
    void persistState()
    void nextTick(scrollToBottom)
  }
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    void send()
  }
}

onMounted(() => {
  void (async () => {
    await restoreLocalAgentState()
    addPickedAttachments(await consumePickedPageFiles('agent:attachments'))
    await checkCapability()
    // 后台合并服务端历史，不阻塞当前会话展示
    try {
      const remote = await listAgentSessions(1, 40)
      localHistorySessions.value = await saveAgentLocalHistory(
        mergeAgentHistorySessions(remote, localHistorySessions.value),
      )
    } catch {
      /* 服务端历史合并失败时继续使用已恢复的本地历史。 */
    }
    await nextTick(syncInputHeight)
    if (messages.value.length) {
      // 恢复消息后静默贴底，避免顶→底闪烁
      if (listSettled.value) listSettled.value = false
      await settleListAtBottom()
    } else {
      listSettled.value = true
    }
  })()
})

onUnmounted(() => {
  clearStreamPersistTimer()
  void persistState()
  stopStream()
  cancelVoiceRecording()
  clearPendingAttachments()
})
</script>

<style scoped src="../styles/views/agent-assistant.css"></style>

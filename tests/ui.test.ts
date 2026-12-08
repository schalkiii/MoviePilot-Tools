import { beforeEach, describe, expect, it, vi } from 'vitest'

const prompt = vi.hoisted(() => vi.fn())
const confirm = vi.hoisted(() => vi.fn())

vi.mock('element-plus', () => ({
  ElMessage: { success: vi.fn(), warning: vi.fn(), error: vi.fn(), info: vi.fn() },
  ElMessageBox: { prompt, confirm },
}))

import { confirmAction, confirmDelete, promptPassword, promptText } from '../utils/ui'

beforeEach(() => {
  prompt.mockReset()
  confirm.mockReset()
})

describe('promptPassword', () => {
  it('返回去掉首尾空格的输入，并对内容做 HTML 转义', async () => {
    prompt.mockResolvedValue({ value: '  secret  ' })
    await expect(promptPassword('<b>旧备份</b>')).resolves.toBe('secret')

    const content = prompt.mock.calls[0][0] as string
    expect(content).toContain('&lt;b&gt;旧备份&lt;/b&gt;')
    expect(content).not.toContain('<b>')
  })
})

describe('promptText', () => {
  it('返回裁剪后的输入', async () => {
    prompt.mockResolvedValue({ value: ' 分组 A ' })
    await expect(promptText('重命名', '请输入名称')).resolves.toBe('分组 A')
  })

  it('用户取消时返回 null', async () => {
    prompt.mockRejectedValue(new Error('cancel'))
    await expect(promptText('重命名', '请输入名称')).resolves.toBeNull()
  })
})

describe('confirmAction', () => {
  it('危险操作用红色按钮文案', async () => {
    confirm.mockResolvedValue('confirm')
    await expect(confirmAction('确定删除？', { kind: 'danger' })).resolves.toBeUndefined()

    const options = confirm.mock.calls[0][2] as Record<string, unknown>
    expect(options.confirmButtonText).toBe('删除')
    expect(options.customClass).toContain('mp-message-box--danger')
    expect(options.lockScroll).toBe(false)
  })

  it('confirmDelete 默认标题与按钮', async () => {
    confirm.mockResolvedValue('confirm')
    await confirmDelete('删除该站点？')

    expect(confirm).toHaveBeenCalledWith(
      '删除该站点？',
      '删除确认',
      expect.objectContaining({ confirmButtonText: '删除' }),
    )
  })
})

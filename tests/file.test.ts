import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { downloadDataUrl, downloadText } from '../utils/file'

const click = vi.fn()
const anchor = { href: '', download: '', style: { display: '' }, click }
const appendChild = vi.fn()
const removeChild = vi.fn()
const createObjectURL = vi.fn(() => 'blob:mock')
const revokeObjectURL = vi.fn()

const originalDocument = globalThis.document
const originalCreate = URL.createObjectURL
const originalRevoke = URL.revokeObjectURL

beforeEach(() => {
  click.mockReset()
  appendChild.mockReset()
  removeChild.mockReset()
  createObjectURL.mockClear()
  revokeObjectURL.mockClear()
  anchor.href = ''
  anchor.download = ''
  anchor.style.display = ''
  vi.stubGlobal('document', {
    createElement: vi.fn(() => anchor),
    body: { appendChild, removeChild },
  })
  URL.createObjectURL = createObjectURL
  URL.revokeObjectURL = revokeObjectURL
})

afterEach(() => {
  vi.stubGlobal('document', originalDocument)
  URL.createObjectURL = originalCreate
  URL.revokeObjectURL = originalRevoke
})

describe('downloadText', () => {
  it('创建 Blob、触发下载并释放 URL', () => {
    downloadText('sites.json', '{"a":1}')

    expect(createObjectURL).toHaveBeenCalledTimes(1)
    const blob = createObjectURL.mock.calls[0][0] as Blob
    expect(blob.type).toBe('application/json')
    expect(anchor.download).toBe('sites.json')
    expect(anchor.href).toBe('blob:mock')
    expect(click).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock')
  })

  it('支持自定义 MIME', () => {
    downloadText('sites.csv', 'a,b', 'text/csv')
    const blob = createObjectURL.mock.calls[0][0] as Blob
    expect(blob.type).toBe('text/csv')
  })
})

describe('downloadDataUrl', () => {
  it('挂载锚点、点击后移除', () => {
    downloadDataUrl('data:image/png;base64,AAA', 'chart.png')

    expect(appendChild).toHaveBeenCalledWith(anchor)
    expect(anchor.href).toBe('data:image/png;base64,AAA')
    expect(anchor.download).toBe('chart.png')
    expect(anchor.style.display).toBe('none')
    expect(click).toHaveBeenCalledTimes(1)
    expect(removeChild).toHaveBeenCalledWith(anchor)
  })
})

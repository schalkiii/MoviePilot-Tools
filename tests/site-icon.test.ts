import { describe, expect, it } from 'vitest'
import {
  matchSupportingDomain,
  siteFaviconCandidates,
  siteFaviconUrl,
} from '../services/site-icon'
import type { SupportingDict } from '../services/site-manage'

const supporting: SupportingDict = {
  '0ff.cc': { id: 1, name: '0ff' },
  'm-team.cc': { id: 2, name: 'M-Team', url: 'https://kp.m-team.cc/' },
}

describe('siteFaviconUrl', () => {
  it('裸域与完整 URL 都返回站点自身 favicon', () => {
    expect(siteFaviconUrl('pt.example.com')).toBe('https://pt.example.com/favicon.ico')
    expect(siteFaviconUrl('https://pt.example.com/some/path')).toBe(
      'https://pt.example.com/favicon.ico',
    )
  })

  it('没有点号的输入返回 null', () => {
    expect(siteFaviconUrl('localhost')).toBeNull()
    expect(siteFaviconUrl('')).toBeNull()
  })
})

describe('siteFaviconCandidates', () => {
  it('返回多个 https 候选', () => {
    const list = siteFaviconCandidates('pt.example.com')
    expect(list.length).toBeGreaterThan(1)
    expect(list.every((url) => url.startsWith('https://'))).toBe(true)
    expect(list.some((url) => url.endsWith('/favicon.ico'))).toBe(true)
  })
})

describe('matchSupportingDomain', () => {
  it('精确匹配适配域名', () => {
    expect(matchSupportingDomain('0ff.cc', supporting)).toBe('0ff.cc')
  })

  it('子域抬升到父域', () => {
    expect(matchSupportingDomain('pt.0ff.cc', supporting)).toBe('0ff.cc')
  })

  it('未知域名返回 null', () => {
    expect(matchSupportingDomain('unknown.test', supporting)).toBeNull()
    expect(matchSupportingDomain('', supporting)).toBeNull()
  })
})

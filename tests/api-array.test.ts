import { describe, expect, it } from 'vitest'
import { asArray } from '../utils/api-array'

describe('asArray 列表解包', () => {
  it('直接数组原样返回', () => {
    expect(asArray<number>([1, 2])).toEqual([1, 2])
  })

  it('解出 data 与 items 包裹', () => {
    expect(asArray<string>({ data: ['a'] })).toEqual(['a'])
    expect(asArray<string>({ items: ['b'] })).toEqual(['b'])
  })

  it('data 优先于 items', () => {
    expect(asArray<string>({ data: ['data'], items: ['items'] })).toEqual(['data'])
  })

  it('data 不是数组时回落到 items', () => {
    expect(asArray<string>({ data: 'x', items: ['items'] })).toEqual(['items'])
  })

  it('空值、字符串、数字都返回空数组', () => {
    expect(asArray(null)).toEqual([])
    expect(asArray(undefined)).toEqual([])
    expect(asArray('text')).toEqual([])
    expect(asArray(3)).toEqual([])
  })

  it('对象里没有 data/items 时返回空数组', () => {
    expect(asArray({ list: [1] })).toEqual([])
  })
})

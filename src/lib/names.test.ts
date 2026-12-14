import { describe, expect, it } from 'vitest'
import { jobNumberLabel, shortName } from './names'

describe('shortName (compact job card crew summary)', () => {
  it.each([
    ['a first and last name', 'Austin Brandt', 'Austin B.'],
    ['a middle name (initial of the last token)', 'Ana Maria Ruiz', 'Ana R.'],
    ['surrounding and repeated whitespace', '  Austin   Brandt  ', 'Austin B.'],
    ['a single token, unchanged', 'Madonna', 'Madonna'],
    ['a single token with whitespace, trimmed', '  Madonna ', 'Madonna'],
    ['the unknown-employee fallback, unchanged', 'Employee #12', 'Employee #12'],
  ])('%s: %j -> %j', (_label, name, expected) => {
    expect(shortName(name)).toBe(expected)
  })
})

describe('jobNumberLabel', () => {
  it.each([
    ['a known job number gets a "#"', '2402', '#2402'],
    ['an unknown job keeps its single "#" (never "##9999")', '#9999', '#9999'],
  ])('%s: %j -> %j', (_label, number, expected) => {
    expect(jobNumberLabel(number)).toBe(expected)
  })
})

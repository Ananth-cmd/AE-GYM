import { describe, expect, it, vi } from 'vitest'

// The store reads the page address when it loads, so it gets an empty one here.
vi.stubGlobal('location', { search: '' })
const { exportAll, readBackup } = await import('../src/lib/store')

const file = (app: unknown, docs: unknown = { core: { profile: { name: 'Sam' } } }) => JSON.stringify({ app, version: 1, docs })

describe('backup files', () => {
  it('opens a backup from before the app was renamed', () => {
    expect(readBackup(file('AE GYM'))).toEqual({ core: { profile: { name: 'Sam' } } })
  })
  it('saves and opens under the new name', () => {
    expect(JSON.parse(exportAll()).app).toBe('Oxblood')
    expect(readBackup(file('Oxblood'))).toEqual({ core: { profile: { name: 'Sam' } } })
  })
  it('turns away anything else', () => {
    for (const bad of ['hello', 'null', '[]', file('Other'), file(undefined), file('Oxblood', {}), file('AE GYM', null)]) expect(() => readBackup(bad), bad).toThrow('That file is not an Oxblood backup.')
  })
})

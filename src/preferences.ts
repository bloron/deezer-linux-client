import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export type CloseBehavior = 'hide' | 'quit'

function preferencesPath(userData: string): string {
  return join(userData, 'preferences.json')
}

export function loadCloseBehavior(userData: string): CloseBehavior {
  try {
    const data: unknown = JSON.parse(readFileSync(preferencesPath(userData), 'utf8'))
    if (data !== null && typeof data === 'object' && 'closeBehavior' in data) {
      if (data.closeBehavior === 'hide' || data.closeBehavior === 'quit') {
        return data.closeBehavior
      }
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.error('Préférences illisibles, comportement par défaut utilisé :', error)
    }
  }
  return 'hide'
}

export function saveCloseBehavior(userData: string, behavior: CloseBehavior): void {
  const path = preferencesPath(userData)
  const temporary = `${path}.${process.pid}.tmp`
  mkdirSync(userData, { recursive: true, mode: 0o700 })
  try {
    writeFileSync(temporary, `${JSON.stringify({ closeBehavior: behavior }, null, 2)}\n`, {
      flag: 'wx',
      mode: 0o600
    })
    renameSync(temporary, path)
  } catch (error) {
    try {
      unlinkSync(temporary)
    } catch {
      // Preserve the original error if writing failed before creating the temporary file.
    }
    throw error
  }
}

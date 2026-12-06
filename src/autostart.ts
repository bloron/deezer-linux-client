import { mkdirSync, readFileSync, realpathSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join } from 'node:path'

const LAUNCHER = '/usr/bin/deezer-linux-client'
const FILENAME = 'deezer-linux-client.desktop'
const MARKER = 'X-Deezer-Linux-Client-Autostart=true'
const DESKTOP_ENTRY = `[Desktop Entry]
Type=Application
Name=Linux Music Client
Exec=${LAUNCHER} --hidden
Terminal=false
${MARKER}
`
const MANAGED_ENTRY = new RegExp(
  `^\\[Desktop Entry\\]\nType=Application\nName=[^\r\n]+\nExec=${LAUNCHER} --hidden\nTerminal=false\n${MARKER}\n$`
)

function isManagedEntry(entry: string): boolean {
  return MANAGED_ENTRY.test(entry)
}

export function isInstalledDeb(executable: string): boolean {
  try {
    return realpathSync(LAUNCHER) === realpathSync(executable)
  } catch {
    return false
  }
}

function autostartPath(): string {
  const configHome = process.env.XDG_CONFIG_HOME
  const configDirectory = configHome && isAbsolute(configHome) ? configHome : join(homedir(), '.config')
  return join(configDirectory, 'autostart', FILENAME)
}

function readEntry(): string | null {
  try {
    return readFileSync(autostartPath(), 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null
    }
    throw error
  }
}

export function isAutostartEnabled(): boolean {
  const entry = readEntry()
  return entry !== null && isManagedEntry(entry)
}

export function setAutostartEnabled(enabled: boolean): void {
  const path = autostartPath()
  const current = readEntry()
  if (current !== null && !isManagedEntry(current)) {
    throw new Error(`Unrecognized existing autostart entry: ${path}`)
  }

  if (enabled) {
    if (current !== null) return
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
    writeFileSync(path, DESKTOP_ENTRY, { flag: 'wx', mode: 0o600 })
  } else if (current !== null) {
    unlinkSync(path)
  }
}

import { dialog, Menu } from 'electron'

import { isAutostartEnabled, setAutostartEnabled } from './autostart.js'
import type { CloseBehavior } from './preferences.js'

export interface PreferenceActions {
  getCloseBehavior: () => CloseBehavior
  setCloseBehavior: (behavior: CloseBehavior) => void
}

function autostartLabel(): string {
  try {
    return `Start on login: ${isAutostartEnabled() ? 'enabled' : 'disabled'}`
  } catch (error) {
    console.error('Unable to read autostart status:', error)
    return 'Start on login: unavailable'
  }
}

function closeLabel(behavior: CloseBehavior): string {
  return `Close window: ${behavior === 'hide' ? 'hide' : 'quit'}`
}

export function createPreferenceItems(
  allowAutostart: boolean,
  actions: PreferenceActions,
  onChange: () => void
): Electron.MenuItemConstructorOptions[] {
  return [
    ...(allowAutostart
      ? [{
          id: 'preference-autostart',
          label: autostartLabel(),
          click: () => {
            try {
              setAutostartEnabled(!isAutostartEnabled())
              onChange()
            } catch (error) {
              console.error('Unable to change autostart setting:', error)
              dialog.showErrorBox('Autostart', String(error))
            }
          }
        }]
      : []),
    {
      id: 'preference-close',
      label: closeLabel(actions.getCloseBehavior()),
      click: () => {
        try {
          const behavior = actions.getCloseBehavior() === 'hide' ? 'quit' : 'hide'
          actions.setCloseBehavior(behavior)
          onChange()
        } catch (error) {
          console.error('Unable to change close preference:', error)
          dialog.showErrorBox('Preferences', String(error))
        }
      }
    }
  ]
}

export function updatePreferenceLabels(
  menu: Menu,
  allowAutostart: boolean,
  actions: PreferenceActions
): void {
  if (allowAutostart) {
    const autostart = menu.getMenuItemById('preference-autostart')
    if (autostart) autostart.label = autostartLabel()
  }
  const close = menu.getMenuItemById('preference-close')
  if (close) close.label = closeLabel(actions.getCloseBehavior())
}

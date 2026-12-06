import { dialog, Menu } from 'electron'

import { isAutostartEnabled, setAutostartEnabled } from './autostart.js'
import type { CloseBehavior } from './preferences.js'

export interface PreferenceActions {
  getCloseBehavior: () => CloseBehavior
  setCloseBehavior: (behavior: CloseBehavior) => void
}

function autostartLabel(): string {
  try {
    return `Démarrage à la connexion : ${isAutostartEnabled() ? 'activé' : 'désactivé'}`
  } catch (error) {
    console.error('Impossible de lire le démarrage automatique :', error)
    return 'Démarrage à la connexion : indisponible'
  }
}

function closeLabel(behavior: CloseBehavior): string {
  return `Fermer la fenêtre : ${behavior === 'hide' ? 'masquer' : 'quitter'}`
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
              console.error('Impossible de modifier le démarrage automatique :', error)
              dialog.showErrorBox('Démarrage automatique', String(error))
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
          console.error('Impossible de modifier la préférence de fermeture :', error)
          dialog.showErrorBox('Préférences', String(error))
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

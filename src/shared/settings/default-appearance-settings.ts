import type { GlobalSettings } from './global-settings-types'
import { UI_LANGUAGE_SYSTEM } from '../i18n/ui-language'
import { DEFAULT_APP_ICON_ID } from '../app-lifecycle/identity/app-icon'
import {
  DEFAULT_LEFT_SIDEBAR_TINT_COLOR,
  DEFAULT_LEFT_SIDEBAR_TINT_OPACITY
} from '../sidebar-list/appearance/left-sidebar-appearance'

export const DEFAULT_APPEARANCE_SETTINGS = {
  theme: 'system',
  pluginAppTheme: null,
  pluginAppThemeLight: null,
  pluginAppThemeDark: null,
  editorThemeLight: null,
  editorThemeDark: null,
  pluginIconTheme: null,
  leftSidebarAppearanceMode: 'default',
  leftSidebarTintColor: DEFAULT_LEFT_SIDEBAR_TINT_COLOR,
  leftSidebarTintOpacity: DEFAULT_LEFT_SIDEBAR_TINT_OPACITY,
  uiLanguage: UI_LANGUAGE_SYSTEM,
  uiLanguagePortugueseMigrationApplied: true,
  appIcon: DEFAULT_APP_ICON_ID
} satisfies Partial<GlobalSettings>

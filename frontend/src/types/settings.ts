export type ThemeMode = 'light' | 'dark' | 'system'

export interface AppSettings {
  theme: ThemeMode

  // Display preferences
  showMetadata: boolean
  showReferences: boolean
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  showMetadata: true,
  showReferences: true,
}
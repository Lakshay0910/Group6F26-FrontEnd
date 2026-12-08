// Available appearance preferences
export type AppearanceMode = 'light' | 'dark' | 'system';

// Colours used throughout the application
export const lightColors = {
  background: '#FFFFFF',
  surface: '#F2F2F2',
  card: '#FFFFFF',

  text: '#262626',
  secondaryText: '#666666',
  border: '#BABABA',
  placeholder: '#787878',

  primary: '#262626',
  primaryText: '#FFFFFF',

  backButtonBackground: '#DBEAFE',
  backButtonText: '#1D4ED8',

  success: '#047857',
  successBackground: '#ECFDF5',

  warning: '#B45309',
  warningBackground: '#FFFBEB',

  error: '#DC2626',
  errorBackground: '#FEF2F2',

  accent: '#2563EB',
};

// Dark mode equivalents
export const darkColors: typeof lightColors = {
  background: '#111827',
  surface: '#1F2937',
  card: '#1F2937',

  text: '#F9FAFB',
  secondaryText: '#CBD5E1',
  border: '#4B5563',
  placeholder: '#9CA3AF',

  primary: '#E5E7EB',
  primaryText: '#111827',

  backButtonBackground: '#1E3A5F',
  backButtonText: '#93C5FD',

  success: '#6EE7B7',
  successBackground: '#064E3B',

  warning: '#FCD34D',
  warningBackground: '#451A03',

  error: '#FCA5A5',
  errorBackground: '#450A0A',

  accent: '#60A5FA',
};

export type ThemeColors = typeof lightColors;
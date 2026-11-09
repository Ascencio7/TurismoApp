const lightColors = {
  primary: '#0E7C86',
  accent: '#F4A261',
  bg: '#F5F7F8',
  card: '#FFFFFF',
  text: '#1F2933',
  muted: '#6B7280',
  border: '#E1E5E8',
  danger: '#D64545',
  star: '#F5B301',
};

const darkColors = {
  primary: '#0E7C86',
  accent: '#F4A261',
  bg: '#111827',
  card: '#1F2937',
  text: '#F3F4F6',
  muted: '#A0AEC0',
  border: '#374151',
  danger: '#F87171',
  star: '#F5B301',
};

export const colors = { ...lightColors };

export const setColorScheme = (isDark) => {
  Object.assign(colors, isDark ? darkColors : lightColors);
};

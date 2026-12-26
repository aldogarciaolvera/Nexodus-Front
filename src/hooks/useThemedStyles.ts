import { useMemo } from 'react';
import { ThemeColors } from '../utils/theme';
import { useTheme } from '../utils/ThemeContext';

/**
 * Memoizes a StyleSheet factory against the current theme colors so styles are
 * only recreated when switching between Dark and Light mode, not on every render.
 */
export function useThemedStyles<T>(factory: (colors: ThemeColors) => T): T {
  const { colors } = useTheme();
  return useMemo(() => factory(colors), [factory, colors]);
}

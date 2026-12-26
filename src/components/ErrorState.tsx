import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { WifiOff, RefreshCw } from 'lucide-react-native';
import { useTheme } from '../utils/ThemeContext';
import { useThemedStyles } from '../hooks/useThemedStyles';
import { ThemeColors } from '../utils/theme';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  compact?: boolean;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'No se pudo cargar la información',
  message = 'Verifica tu conexión a internet o intenta nuevamente en unos segundos.',
  onRetry,
  retryLabel = 'Reintentar',
  compact = false,
}) => {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.container, compact && styles.containerCompact]}>
      <View style={styles.iconWrap}>
        <WifiOff size={compact ? 20 : 24} color={theme.colors.neonCyan} />
      </View>
      <Text style={[styles.title, compact && styles.titleCompact]}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {onRetry ? (
        <TouchableOpacity
          style={styles.retryBtn}
          onPress={onRetry}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={retryLabel}
        >
          <RefreshCw size={14} color={theme.colors.obsidian} />
          <Text style={styles.retryText}>{retryLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.borderGlow,
      padding: 24,
      alignItems: 'center',
      justifyContent: 'center',
      marginVertical: 8,
    },
    containerCompact: {
      padding: 16,
    },
    iconWrap: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.surfaceLight,
      borderWidth: 1,
      borderColor: colors.borderGlow,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    title: {
      fontFamily: 'Geist_700Bold',
      fontSize: 15,
      color: colors.text,
      textAlign: 'center',
      marginBottom: 6,
    },
    titleCompact: {
      fontSize: 14,
    },
    message: {
      fontFamily: 'Geist_400Regular',
      fontSize: 13,
      color: colors.mutedText,
      textAlign: 'center',
      lineHeight: 19,
      marginBottom: 16,
    },
    retryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.neonCyan,
      paddingVertical: 10,
      paddingHorizontal: 20,
      borderRadius: 999,
    },
    retryText: {
      fontFamily: 'Geist_700Bold',
      fontSize: 13,
      color: colors.obsidian,
    },
  });

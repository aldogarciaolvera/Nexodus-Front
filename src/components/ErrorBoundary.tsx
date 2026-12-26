import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { AlertTriangle, RefreshCw } from 'lucide-react-native';
import { darkColors } from '../utils/theme';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Ocurrió un error inesperado en la interfaz.',
    };
  }

  componentDidCatch(error: Error) {
    if (__DEV__) {
      console.error('[ErrorBoundary] Uncaught error:', error);
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <View style={styles.card}>
            <View style={styles.iconWrap}>
              <AlertTriangle size={28} color={darkColors.neonCyan} />
            </View>
            <Text style={styles.title}>Algo salió mal</Text>
            <Text style={styles.subtitle}>
              La aplicación encontró un problema inesperado. Tus datos locales están a salvo.
            </Text>
            {__DEV__ && this.state.errorMessage ? (
              <Text style={styles.devError} numberOfLines={4}>
                {this.state.errorMessage}
              </Text>
            ) : null}
            <TouchableOpacity
              style={styles.retryButton}
              onPress={this.handleReset}
              accessibilityRole="button"
              accessibilityLabel="Reintentar y volver a cargar la aplicación"
            >
              <RefreshCw size={16} color={darkColors.obsidian} />
              <Text style={styles.retryText}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: darkColors.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: darkColors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: darkColors.borderGlow,
    padding: 24,
    alignItems: 'center',
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: darkColors.surfaceLight,
    borderWidth: 1,
    borderColor: darkColors.borderGlow,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: darkColors.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: darkColors.mutedText,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  devError: {
    width: '100%',
    fontSize: 12,
    color: darkColors.error,
    backgroundColor: darkColors.obsidian,
    borderWidth: 1,
    borderColor: darkColors.borderGlow,
    borderRadius: 10,
    padding: 10,
    marginBottom: 16,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: darkColors.neonCyan,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 999,
    width: '100%',
  },
  retryText: {
    fontSize: 14,
    fontWeight: '700',
    color: darkColors.obsidian,
  },
});

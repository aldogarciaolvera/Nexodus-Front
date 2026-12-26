import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Flame, Dumbbell, CheckCircle2, Circle } from 'lucide-react-native';
import { useTheme } from '../../../utils/ThemeContext';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { ThemeColors } from '../../../utils/theme';
import { WarmupExercise } from '../../../services/gym.service';

interface WarmupPhaseCardProps {
  warmupMinutes: number;
  warmupExercises: WarmupExercise[];
  completedWarmupIdxs: Set<number>;
  onToggleWarmupDone: (idx: number) => void;
  onStartMainExercises: () => void;
}

export const WarmupPhaseCard: React.FC<WarmupPhaseCardProps> = React.memo(({
  warmupMinutes,
  warmupExercises,
  completedWarmupIdxs,
  onToggleWarmupDone,
  onStartMainExercises,
}) => {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.warmupPhaseCard}>
      <View style={styles.warmupPhaseHeader}>
        <View style={styles.warmupBadge}>
          <Flame size={14} color={theme.colors.neonCyan} />
          <Text style={styles.warmupBadgeText}>
            FASE 1 • CALENTAMIENTO ({warmupMinutes} MIN)
          </Text>
        </View>
        <Text style={styles.warmupPhaseTitle}>Prepara tu cuerpo antes de levantar</Text>
        <Text style={styles.warmupPhaseSub}>
          Completa estos ejercicios de movilidad y activación antes de pasar a tus ejercicios principales.
        </Text>
      </View>

      {warmupExercises.length > 0 ? (
        <View style={{ gap: 10 }}>
          {warmupExercises.map((w, idx) => {
            const done = completedWarmupIdxs.has(idx);
            return (
              <TouchableOpacity
                key={`active_warmup_${idx}_${w.name}`}
                style={[styles.warmupCheckRow, done && styles.warmupCheckRowDone]}
                onPress={() => onToggleWarmupDone(idx)}
                activeOpacity={0.8}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: done }}
                accessibilityLabel={`${w.name}, ${w.durationSeconds} segundos`}
              >
                {w.thumbUrl ? (
                  <Image source={{ uri: w.thumbUrl }} style={styles.warmupRowThumb} contentFit="contain" />
                ) : (
                  <View style={styles.warmupRowIcon}>
                    <Flame size={16} color={theme.colors.neonCyan} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.warmupRowTitle, done && styles.warmupRowTitleDone]}>
                    {idx + 1}. {w.name}
                  </Text>
                  <Text style={styles.warmupRowMeta}>
                    {w.durationSeconds}s{w.focus ? ` • ${w.focus}` : ''}
                  </Text>
                </View>
                {done ? (
                  <CheckCircle2 size={22} color={theme.colors.neonCyan} />
                ) : (
                  <Circle size={22} color={theme.colors.mutedText} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      ) : (
        <View style={styles.warmupEmptyBox}>
          <Text style={styles.warmupPhaseSub}>
            Realiza {warmupMinutes} minutos de movilidad articular y series de aproximación ligeras.
          </Text>
        </View>
      )}

      <TouchableOpacity
        style={styles.startMainExercisesBtn}
        onPress={onStartMainExercises}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Pasar a ejercicios principales"
      >
        <Dumbbell size={16} color={theme.colors.obsidian} />
        <Text style={styles.startMainExercisesText}>
          Pasar a Ejercicios Principales →
        </Text>
      </TouchableOpacity>
    </View>
  );
});

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    warmupPhaseCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.borderGlow,
      padding: 16,
      gap: 14,
    },
    warmupPhaseHeader: {
      gap: 6,
    },
    warmupBadge: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      backgroundColor: 'rgba(0, 240, 255, 0.1)',
      borderWidth: 1,
      borderColor: 'rgba(0, 240, 255, 0.3)',
    },
    warmupBadgeText: {
      fontFamily: 'JetBrainsMono_500Medium',
      fontSize: 10,
      color: colors.neonCyan,
      letterSpacing: 0.7,
    },
    warmupPhaseTitle: {
      fontFamily: 'Geist_700Bold',
      fontSize: 18,
      color: colors.text,
      marginTop: 4,
    },
    warmupPhaseSub: {
      fontFamily: 'Geist_400Regular',
      fontSize: 13,
      color: colors.mutedText,
      lineHeight: 19,
    },
    warmupCheckRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surfaceLight,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.borderGlow,
      padding: 12,
    },
    warmupCheckRowDone: {
      borderColor: 'rgba(0, 240, 255, 0.45)',
      opacity: 0.78,
    },
    warmupRowThumb: {
      width: 44,
      height: 44,
      borderRadius: 10,
      backgroundColor: colors.white,
    },
    warmupRowIcon: {
      width: 44,
      height: 44,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderGlow,
      alignItems: 'center',
      justifyContent: 'center',
    },
    warmupRowTitle: {
      fontFamily: 'Geist_600SemiBold',
      fontSize: 14,
      color: colors.text,
    },
    warmupRowTitleDone: {
      textDecorationLine: 'line-through',
      color: colors.mutedText,
    },
    warmupRowMeta: {
      fontFamily: 'JetBrainsMono_400Regular',
      fontSize: 11,
      color: colors.neonCyan,
      marginTop: 2,
    },
    warmupEmptyBox: {
      backgroundColor: colors.surfaceLight,
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.borderGlow,
    },
    startMainExercisesBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.neonCyan,
      borderRadius: 12,
      paddingVertical: 15,
      marginTop: 4,
    },
    startMainExercisesText: {
      fontFamily: 'Geist_700Bold',
      fontSize: 14,
      color: colors.obsidian,
    },
  });

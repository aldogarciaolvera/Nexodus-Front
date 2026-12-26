import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '../../../utils/ThemeContext';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { ThemeColors } from '../../../utils/theme';
import { useQuery } from '@tanstack/react-query';
import { HabitService, HabitDto, getHabitTodayStatus } from '../../../services/habit.service';
import { queryKeys } from '../../../services/queryKeys';
import { Skeleton } from '../../../components/Skeleton';
import { useCarouselNavStore } from '../../../store/carouselNavStore';
import { Repeat, Flame, Check } from 'lucide-react-native';

const EMPTY_HABITS: HabitDto[] = [];

export const HabitsCard: React.FC = () => {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  const { data: habits = EMPTY_HABITS, isLoading } = useQuery<HabitDto[]>({
    queryKey: queryKeys.habits.all,
    queryFn: () => HabitService.getAll(false, 14),
    staleTime: 60 * 1000,
  });

  const { totalHabits, completedHabits, progressPercent, pendingHabits } = useMemo(() => {
    const total = habits.length;
    const completed = habits.filter(h => getHabitTodayStatus(h).isCompleted).length;
    const progress = total > 0 ? (completed / total) * 100 : 0;

    // Show only pending (not yet completed today) habits, sorted by highest streak
    const pending = habits
      .filter(h => !getHabitTodayStatus(h).isCompleted)
      .sort((a, b) => (b.currentStreak || 0) - (a.currentStreak || 0));

    return {
      totalHabits: total,
      completedHabits: completed,
      progressPercent: progress,
      pendingHabits: pending.slice(0, 3),
    };
  }, [habits]);

  const handlePressCard = () => {
    useCarouselNavStore.getState().navigateToTab('Tasks', 'habits');
  };

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.8}
      onPress={handlePressCard}
      accessibilityRole="button"
      accessibilityLabel={`Tarjeta de hábitos: ${completedHabits} de ${totalHabits} completados hoy. Toca para ver tus hábitos.`}
    >
      <View>
        <View style={styles.header}>
          <Repeat size={16} color={theme.colors.neonCyan} />
          <Text style={styles.headerTitle} numberOfLines={1}>Hábitos</Text>
        </View>

        {isLoading ? (
          <Skeleton width={120} height={18} style={{ marginBottom: 8, borderRadius: 4 }} />
        ) : (
          <Text style={styles.subtitle} numberOfLines={1}>
            {totalHabits === 0
              ? 'Sin Hábitos'
              : progressPercent === 100
                ? 'Todos Listos'
                : `${completedHabits}/${totalHabits} Completados`}
          </Text>
        )}

        {/* Pending Habits List (full-width single line per habit, max 3) */}
        <View style={styles.habitList}>
          {isLoading ? (
            <>
              <Skeleton width="100%" height={14} style={{ borderRadius: 4 }} />
              <Skeleton width="85%" height={14} style={{ borderRadius: 4 }} />
              <Skeleton width="70%" height={14} style={{ borderRadius: 4 }} />
            </>
          ) : totalHabits === 0 ? (
            <Text style={styles.emptyText}>Crea tus primeros hábitos</Text>
          ) : pendingHabits.length === 0 ? (
            <View style={styles.allDoneRow}>
              <View style={[styles.bullet, { backgroundColor: theme.colors.neonCyan, borderColor: theme.colors.neonCyan }]}>
                <Check size={8} color={theme.colors.obsidian} strokeWidth={3} />
              </View>
              <Text style={styles.allDoneText} numberOfLines={1}>
                Sin pendientes hoy
              </Text>
            </View>
          ) : (
            pendingHabits.map((habit) => (
              <View key={habit.id} style={styles.habitItem}>
                <View
                  style={[
                    styles.bullet,
                    { borderColor: habit.color || theme.colors.neonCyan, backgroundColor: 'transparent' },
                  ]}
                />

                <Text
                  style={styles.habitText}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {habit.name}
                </Text>

                {habit.currentStreak > 0 ? (
                  <View style={styles.streakBadge}>
                    <Flame size={9} color={theme.colors.warning} />
                    <Text style={styles.streakText}>{habit.currentStreak}</Text>
                  </View>
                ) : null}
              </View>
            ))
          )}
        </View>

        {/* Progress Bar Graphic Below */}
        <View style={styles.progressSection}>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.min(100, Math.max(0, progressPercent))}%` },
              ]}
            />
          </View>
          <Text style={styles.progressPercentText}>
            {totalHabits > 0 ? `${Math.round(progressPercent)}%` : '0%'}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderColor: colors.borderGlow,
      borderWidth: 1,
      borderRadius: 16,
      padding: 14,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 8,
    },
    headerTitle: {
      fontSize: 10.5,
      letterSpacing: 0.5,
      color: colors.mutedText,
      textTransform: 'uppercase',
      fontFamily: 'JetBrainsMono_500Medium',
      flex: 1,
    },
    subtitle: {
      fontSize: 13,
      color: colors.white,
      letterSpacing: -0.5,
      marginBottom: 10,
      fontFamily: 'Geist_500Medium',
    },
    habitList: {
      gap: 6,
      marginBottom: 12,
    },
    habitItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    bullet: {
      width: 11,
      height: 11,
      borderRadius: 5.5,
      borderWidth: 1.5,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    habitText: {
      flex: 1,
      fontSize: 12,
      color: colors.slate200,
      fontFamily: 'Geist_400Regular',
    },
    streakBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
      backgroundColor: 'rgba(245, 158, 11, 0.1)',
      paddingHorizontal: 4,
      paddingVertical: 1,
      borderRadius: 4,
      flexShrink: 0,
    },
    streakText: {
      fontSize: 9.5,
      color: colors.warning,
      fontFamily: 'JetBrainsMono_600SemiBold',
    },
    allDoneRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    allDoneText: {
      flex: 1,
      fontSize: 12,
      color: colors.neonCyan,
      fontFamily: 'Geist_500Medium',
    },
    emptyText: {
      fontSize: 11,
      color: colors.slate400,
      fontFamily: 'Geist_400Regular',
      fontStyle: 'italic',
    },
    progressSection: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    progressTrack: {
      flex: 1,
      height: 5,
      borderRadius: 999,
      backgroundColor: colors.surfaceLight,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: 999,
      backgroundColor: colors.neonCyan,
    },
    progressPercentText: {
      fontSize: 10.5,
      fontFamily: 'JetBrainsMono_600SemiBold',
      color: colors.neonCyan,
      minWidth: 28,
      textAlign: 'right',
    },
  });

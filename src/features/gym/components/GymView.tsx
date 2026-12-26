import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StyleProp, TextStyle } from 'react-native';
import { useTheme } from '../../../utils/ThemeContext';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { ThemeColors } from '../../../utils/theme';
import { Activity, Play, Target, CheckCircle2, Cpu } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { UserService } from '../../../services/user.service';
import { gymService } from '../../../services/gym.service';
import { useAlertStore, AlertState } from '../../../store/alertStore';
import { Skeleton } from '../../../components/Skeleton';
import { ErrorState } from '../../../components/ErrorState';
import { useWorkoutStore } from '../../../store/workoutStore';
import { GymOnboardingModal } from './GymOnboardingModal';
import { MuscleRecoveryCard } from './MuscleRecoveryCard';
import { StreakCard } from './StreakCard';
import { StretchingView } from './StretchingView';
import { CardioView } from './CardioView';
import { AppNavigationProp } from '../../../utils/navigation';
import { queryKeys } from '../../../services/queryKeys';

const SessionDurationText = React.memo(({ style }: { style: StyleProp<TextStyle> }) => {
  const elapsedSeconds = useWorkoutStore((s) => s.elapsedSeconds);
  const isActive = useWorkoutStore((s) => s.isActive);
  const isPaused = useWorkoutStore((s) => s.isPaused);
  const activeRoutine = useWorkoutStore((s) => s.activeRoutine);
  const mins = Math.floor(elapsedSeconds / 60);
  const secs = elapsedSeconds % 60;
  const formatted = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  return (
    <Text style={style}>
      {isActive && activeRoutine ? (isPaused ? `${formatted} (PAUSA)` : formatted) : '00:00'}
    </Text>
  );
});

export const GymView = () => {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const navigation = useNavigation<AppNavigationProp>();
  const queryClient = useQueryClient();
  const [activeSubTab, setActiveSubTab] = useState<'weights' | 'stretching' | 'cardio'>('weights');

  const { 
    isActive, 
    isPaused,
    activeRoutine, 
    currentExerciseIndex,
    startWorkout, 
    resumeWorkout,
    initFromBackend,
  } = useWorkoutStore();

  useEffect(() => {
    initFromBackend();
  }, [initFromBackend]);

  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const { data: profile, isLoading } = useQuery({
    queryKey: queryKeys.gym.profile,
    queryFn: UserService.getProfile,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const {
    data: routines = [],
    isLoading: isLoadingRoutines,
    isError: isErrorRoutines,
    refetch: refetchRoutines,
  } = useQuery({
    queryKey: queryKeys.gym.routines,
    queryFn: gymService.getRoutines,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const deleteMutation = useMutation({
    mutationFn: gymService.deleteRoutine,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.gym.routines });
      useAlertStore.getState().showAlert('Éxito', 'La rutina ha sido eliminada.', 'success');
    },
    onError: () => {
      useAlertStore.getState().showAlert('Error', 'No se pudo eliminar la rutina.', 'error');
    }
  });

  const confirmDelete = (routineId: string, routineName: string) => {
    useAlertStore.getState().showAlert({
      title: 'Eliminar Rutina',
      message: `¿Estás seguro que deseas eliminar la rutina "${routineName}"?`,
      type: 'error',
      buttons: [
        { text: 'Cancelar', style: 'cancel', onPress: () => useAlertStore.getState().hideAlert() },
        { 
          text: 'Eliminar', 
          style: 'destructive', 
          onPress: () => {
            useAlertStore.getState().hideAlert();
            deleteMutation.mutate(routineId);
          }
        }
      ]
    });
  };

  const { data: workoutLogs = [] } = useQuery({
    queryKey: queryKeys.gym.workouts,
    queryFn: gymService.getWorkoutLogs,
  });

  const getDayNumber = () => {
    const day = new Date().getDay();
    return day === 0 ? 7 : day;
  };

  const todayRoutineLight = routines.find(r => r.targetDay === getDayNumber());
  
  const { data: todayRoutineFull } = useQuery({
    queryKey: queryKeys.gym.routine(todayRoutineLight?.id),
    queryFn: () => gymService.getRoutineById(todayRoutineLight!.id),
    enabled: !!todayRoutineLight?.id,
  });

  const todayRoutine = todayRoutineFull || todayRoutineLight;
  const exercisesCount = todayRoutine?.exercises?.length || 0;

  const todayDateString = new Date().toISOString().split('T')[0];
  const completedTodayWorkout = todayRoutine ? workoutLogs.find(log => 
    log.routineId === todayRoutine.id && 
    log.dateCompleted.startsWith(todayDateString)
  ) : undefined;

  if (isLoading || isLoadingRoutines) {
    return (
      <View style={{ gap: 16 }}>
        <Skeleton width="50%" height={24} style={{ marginBottom: 8 }} />
        <Skeleton width="100%" height={140} borderRadius={16} />
        <Skeleton width="100%" height={80} borderRadius={16} />
        <Skeleton width="100%" height={90} borderRadius={16} />
      </View>
    );
  }

  if (isErrorRoutines && routines.length === 0) {
    return (
      <ErrorState
        title="No se pudieron cargar tus rutinas"
        message="Hubo un problema al sincronizar tu módulo de gimnasio."
        onRetry={() => refetchRoutines()}
      />
    );
  }

  // Si no tiene peso O altura, mostrar la pantalla de bienvenida/onboarding
  if (!profile?.weight || !profile?.height) {
    return <GymOnboardingModal profile={profile} />;
  }

  const strengthRoutines = routines.filter((r) => r.routineType !== 'Stretching');
  const personalStretchingRoutines = routines.filter((r) => r.routineType === 'Stretching');

  return (
    <View style={styles.container}>
      {/* Segmented Sub-Tabs: Pesas | Estiramientos | Cardio */}
      <View style={styles.subTabsTrack}>
        {([
          { id: 'weights', label: 'Pesas' },
          { id: 'stretching', label: 'Estiramientos' },
          { id: 'cardio', label: 'Cardio' },
        ] as const).map((tab) => {
          const active = activeSubTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[styles.subTabPill, active && styles.subTabPillActive]}
              onPress={() => setActiveSubTab(tab.id)}
              activeOpacity={0.8}
            >
              <Text style={[styles.subTabText, active && styles.subTabTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {activeSubTab === 'stretching' ? (
        <StretchingView personalStretchingRoutines={personalStretchingRoutines} />
      ) : activeSubTab === 'cardio' ? (
        <CardioView userWeightKg={profile?.weight} />
      ) : (
        <>
      {/* Session Execution Card */}
      {completedTodayWorkout ? (
        <View style={styles.sessionCard}>
          <View style={styles.sessionTop}>
            <View style={styles.sessionInfo}>
              <Text style={styles.microcycleText}>RUTINA COMPLETADA</Text>
              <Text style={styles.sessionTitle}>{todayRoutine?.name}</Text>
              <Text style={styles.sessionFocus}>¡Buen trabajo hoy!</Text>
            </View>
            <View style={styles.progressCircle}>
              <CheckCircle2 color={theme.colors.neonCyan} size={32} />
            </View>
          </View>

          <View style={styles.metricsRow}>
            <View style={styles.metricItem}>
              <Text style={styles.metricLabel}>DURACION</Text>
              <Text style={styles.metricValue}>
                {formatTime(completedTodayWorkout.durationInSeconds)}
              </Text>
            </View>
          </View>
        </View>
      ) : todayRoutine ? (
        <View style={styles.sessionCard}>
          <View style={styles.sessionTop}>
            <View style={styles.sessionInfo}>
              <Text style={styles.microcycleText}>RUTINA DEL DÍA</Text>
              <Text style={styles.sessionTitle}>{todayRoutine.name}</Text>
              <Text style={styles.sessionFocus}>{todayRoutine.description}</Text>
            </View>
            <View style={styles.progressCircle}>
              <Text style={styles.progressText}>
                {isActive && activeRoutine ? Math.round((currentExerciseIndex / activeRoutine.exercises.length) * 100) : 0}%
              </Text>
              <Text style={styles.progressSub}>
                {isActive && activeRoutine ? currentExerciseIndex : 0}/{exercisesCount}
              </Text>
            </View>
          </View>

          <View style={styles.metricsRow}>
            <View style={styles.metricItem}>
              <Text style={styles.metricLabel}>DURACION</Text>
              <SessionDurationText style={styles.metricValue} />
            </View>
          </View>

          <TouchableOpacity 
            style={styles.resumeButton}
            activeOpacity={0.8}
            onPress={async () => {
              if (isActive) {
                resumeWorkout();
                navigation.navigate('ActiveWorkout');
              } else if (todayRoutine) {
                await startWorkout(todayRoutine);
                navigation.navigate('ActiveWorkout');
              }
            }}
          >
            <View style={styles.playIconContainer}>
              <Play color={theme.colors.obsidian} size={12} fill={theme.colors.obsidian} />
            </View>
            <View>
              <Text style={styles.resumeTitle}>{isActive && activeRoutine ? 'Continuar Rutina' : 'Comenzar Rutina'}</Text>
              <Text style={styles.resumeSub}>
                {isActive && activeRoutine
                  ? (isPaused ? 'Rutina en pausa' : 'Rutina en progreso')
                  : 'Listo para empezar'}
              </Text>
            </View>
            <View style={{flex: 1}}/>
            <Text style={{color: theme.colors.mutedText}}>→</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={[styles.sessionCard, { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 }]}>
          <Target color={theme.colors.slate400} size={48} style={{ marginBottom: 16 }} />
          <Text style={[styles.sessionTitle, { marginBottom: 8 }]}>Día de Descanso</Text>
          <Text style={[styles.sessionFocus, { textAlign: 'center' }]}>
            No tienes ninguna rutina programada para hoy.{'\n'}Puedes descansar o crear una nueva.
          </Text>
          <TouchableOpacity 
            style={[styles.resumeButton, { marginTop: 24, alignSelf: 'center', width: 'auto', paddingHorizontal: 24, backgroundColor: theme.colors.neonCyan }]}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('CreateRoutine')}
          >
            <Text style={[styles.resumeTitle, { color: theme.colors.obsidian }]}>Crear Rutina</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Protocol Streak Card */}
      <StreakCard />

      {/* Muscular Recovery Status */}
      <MuscleRecoveryCard />

      {/* Routine List */}
      {strengthRoutines.sort((a, b) => (a.targetDay || 0) - (b.targetDay || 0)).map((routine, idx) => {
        const days = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
        // targetDay 1 = Monday, 7 = Sunday
        const dayName = routine.targetDay ? (routine.targetDay === 7 ? days[0] : days[routine.targetDay]) : 'Sin día asignado';
        const totalExercises = routine.exerciseCount ?? routine.exercises?.length ?? 0;
        
        return (
          <TouchableOpacity 
            key={routine.id || idx} 
            style={styles.exerciseCard}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('CreateRoutine', { routineId: routine.id })}
            onLongPress={() => confirmDelete(routine.id, routine.name)}
            delayLongPress={500}
          >
            <View style={styles.exerciseTop}>
              <View style={styles.exerciseIcon}><Activity color={theme.colors.obsidian} size={16}/></View>
              <View style={styles.exerciseInfo}>
                <View style={styles.exerciseTitleRow}>
                  <Text style={styles.exerciseTitle} numberOfLines={1}>{routine.name}</Text>
                  <View style={[styles.originPill, routine.isAiGenerated && styles.originPillAi]}>
                    {routine.isAiGenerated && (
                      <Cpu color={theme.colors.neonCyan} size={10} />
                    )}
                    <Text style={[styles.originPillText, routine.isAiGenerated && styles.originPillTextAi]}>
                      {routine.isAiGenerated ? 'IA' : 'MANUAL'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.exerciseSub}>
                  <Text style={{color: theme.colors.neonCyan}}>{dayName}</Text> • {routine.difficultyLevel || 'Beginner'} • {totalExercises} Ejercicios
                </Text>
              </View>
            </View>
            {routine.description ? (
              <Text style={{ fontFamily: 'Geist_400Regular', fontSize: 12, color: theme.colors.mutedText, marginTop: 8 }}>
                {routine.description}
              </Text>
            ) : null}
          </TouchableOpacity>
        );
      })}
        </>
      )}
    </View>
  );
};

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: {
    width: '100%',
  },
  subTabsTrack: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.borderGlow,
    padding: 4,
    marginBottom: 18,
    gap: 4,
  },
  subTabPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subTabPillActive: {
    backgroundColor: colors.surfaceLight,
    borderWidth: 1,
    borderColor: colors.neonCyan,
  },
  subTabText: {
    fontFamily: 'Geist_600SemiBold',
    fontSize: 13,
    color: colors.mutedText,
  },
  subTabTextActive: {
    color: colors.neonCyan,
  },
  sessionCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: colors.borderGlow,
  },
  sessionTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  sessionInfo: {
    flex: 1,
  },
  microcycleText: {
    fontFamily: 'JetBrainsMono_500Medium',
    fontSize: 10,
    color: colors.neonCyan,
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  sessionTitle: {
    fontFamily: 'Geist_700Bold',
    fontSize: 18,
    color: colors.text,
    marginBottom: 4,
  },
  sessionFocus: {
    fontFamily: 'Geist_400Regular',
    fontSize: 13,
    color: colors.mutedText,
  },
  progressCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: colors.neonCyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressText: {
    fontFamily: 'Geist_700Bold',
    fontSize: 12,
    color: colors.text,
  },
  progressSub: {
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 9,
    color: colors.mutedText,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  metricItem: {
    alignItems: 'flex-start',
  },
  metricLabel: {
    fontFamily: 'JetBrainsMono_500Medium',
    fontSize: 9,
    color: colors.mutedText,
    marginBottom: 4,
  },
  metricValue: {
    fontFamily: 'JetBrainsMono_500Medium',
    fontSize: 13,
    color: colors.text,
  },
  resumeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceLight,
    padding: 12,
    borderRadius: 12,
  },
  playIconContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.neonCyan,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  resumeTitle: {
    fontFamily: 'Geist_600SemiBold',
    fontSize: 13,
    color: colors.text,
  },
  resumeSub: {
    fontFamily: 'Geist_400Regular',
    fontSize: 11,
    color: colors.mutedText,
  },
  exerciseCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.borderGlow,
  },
  exerciseTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  exerciseIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.neonCyan,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  exerciseInfo: {
    flex: 1,
  },
  exerciseTitle: {
    fontFamily: 'Geist_600SemiBold',
    fontSize: 15,
    color: colors.text,
    flexShrink: 1,
  },
  exerciseTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 2,
  },
  originPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: colors.surfaceLight,
    borderWidth: 1,
    borderColor: colors.borderGlow,
  },
  originPillAi: {
    backgroundColor: 'rgba(0, 240, 255, 0.1)',
    borderColor: 'rgba(0, 240, 255, 0.35)',
  },
  originPillText: {
    fontFamily: 'JetBrainsMono_500Medium',
    fontSize: 9,
    color: colors.mutedText,
    letterSpacing: 0.6,
  },
  originPillTextAi: {
    color: colors.neonCyan,
  },
  exerciseSub: {
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 10,
    color: colors.mutedText,
  },
});

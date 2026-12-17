import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import {
  Play,
  Copy,
  Plus,
  X,
  Pause,
  SkipForward,
  SkipBack,
  CheckCircle2,
  Wind,
  BrainCircuit,
  List,
  Clock,
} from 'lucide-react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../../utils/ThemeContext';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { ThemeColors } from '../../../utils/theme';
import { gymService, Routine, RoutineExercise, Exercise } from '../../../services/gym.service';
import { useAlertStore } from '../../../store/alertStore';
import { queryKeys } from '../../../services/queryKeys';
import { AppNavigationProp } from '../../../utils/navigation';
import { Skeleton } from '../../../components/Skeleton';
import { ErrorState } from '../../../components/ErrorState';
import { translateBodyPart, translateMuscle } from '../../../utils/gymTranslations';

interface StretchingViewProps {
  personalStretchingRoutines: Routine[];
}

const parseTemplatePurpose = (raw?: string) => {
  if (!raw) return { label: 'Movilidad', key: '' };
  const [label, key] = raw.split('|');
  return { label: label || 'Movilidad', key: key || '' };
};

const getExerciseDetails = (item?: RoutineExercise): Exercise | undefined => {
  return item?.exercise || item?.exerciseDetails;
};

export const StretchingView: React.FC<StretchingViewProps> = ({ personalStretchingRoutines }) => {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const navigation = useNavigation<AppNavigationProp>();
  const queryClient = useQueryClient();
  const showAlert = useAlertStore((s) => s.showAlert);

  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [previewRoutine, setPreviewRoutine] = useState<Routine | null>(null);
  const [activeRoutine, setActiveRoutine] = useState<Routine | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [isPaused, setIsPaused] = useState(false);

  const { data: templates = [], isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.gym.stretchingTemplates,
    queryFn: gymService.getStretchingTemplates,
    staleTime: 10 * 60 * 1000,
  });

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tpl of templates) {
      const { label } = parseTemplatePurpose(tpl.purpose);
      counts.set(label, (counts.get(label) || 0) + 1);
    }
    return [
      { label: 'Todos', count: templates.length },
      ...Array.from(counts.entries()).map(([label, count]) => ({ label, count })),
    ];
  }, [templates]);

  const filteredTemplates = useMemo(() => {
    if (selectedCategory === 'Todos') return templates;
    return templates.filter((tpl) => parseTemplatePurpose(tpl.purpose).label === selectedCategory);
  }, [templates, selectedCategory]);

  const cloneMutation = useMutation({
    mutationFn: (templateKey: string) => gymService.cloneStretchingTemplate(templateKey),
    onSuccess: (cloned) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.gym.routines });
      setPreviewRoutine(null);
      showAlert('Copia Guardada', `"${cloned.name}" se guardó en tus rutinas para que puedas editarla.`, 'success');
      navigation.navigate('CreateRoutine', { routineId: cloned.id, routineType: 'Stretching' });
    },
    onError: (e: Error) => {
      showAlert('Error', e.message || 'No se pudo clonar la plantilla.', 'error');
    },
  });

  useEffect(() => {
    if (!activeRoutine || isPaused) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (currentIdx + 1 < (activeRoutine.exercises?.length || 0)) {
            const nextIdx = currentIdx + 1;
            setCurrentIdx(nextIdx);
            return activeRoutine.exercises[nextIdx]?.reps || 30;
          } else {
            clearInterval(timer);
            showAlert(
              'Estiramiento Completado',
              `Finalizaste "${activeRoutine.name}". Esta sesión es opcional y no afecta tu racha de pesas.`,
              'success'
            );
            setActiveRoutine(null);
            return 0;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activeRoutine, isPaused, currentIdx, showAlert]);

  const startGuidedSession = async (routine: Routine) => {
    let targetRoutine = routine;
    if ((!targetRoutine.exercises || targetRoutine.exercises.length === 0) && targetRoutine.id) {
      try {
        targetRoutine = await queryClient.fetchQuery({
          queryKey: queryKeys.gym.routine(targetRoutine.id),
          queryFn: () => gymService.getRoutineById(targetRoutine.id),
          staleTime: 10 * 60 * 1000,
        });
      } catch {
        showAlert('Error', 'No se pudieron cargar las posturas de esta rutina.', 'error');
        return;
      }
    }
    if (!targetRoutine.exercises || targetRoutine.exercises.length === 0) {
      showAlert('Sin ejercicios', 'Esta rutina de estiramiento no tiene ejercicios aún.', 'info');
      return;
    }
    setPreviewRoutine(null);
    setActiveRoutine(targetRoutine);
    setCurrentIdx(0);
    setSecondsLeft(targetRoutine.exercises[0]?.reps || 30);
    setIsPaused(false);
  };

  const handlePrevStretch = () => {
    if (!activeRoutine || currentIdx <= 0) return;
    const prev = currentIdx - 1;
    setCurrentIdx(prev);
    setSecondsLeft(activeRoutine.exercises[prev]?.reps || 30);
  };

  const handleNextStretch = () => {
    if (!activeRoutine) return;
    if (currentIdx + 1 < activeRoutine.exercises.length) {
      const next = currentIdx + 1;
      setCurrentIdx(next);
      setSecondsLeft(activeRoutine.exercises[next]?.reps || 30);
    } else {
      showAlert('Estiramiento Completado', `Finalizaste "${activeRoutine.name}".`, 'success');
      setActiveRoutine(null);
    }
  };

  const currentStretch = activeRoutine?.exercises?.[currentIdx];
  const currentStretchDetails = getExerciseDetails(currentStretch);
  const nextStretch = activeRoutine?.exercises?.[currentIdx + 1];
  const nextStretchDetails = getExerciseDetails(nextStretch);
  const totalExercisesCount = activeRoutine?.exercises?.length || 1;
  const progressPct = Math.round(((currentIdx + 1) / totalExercisesCount) * 100);

  return (
    <View style={styles.container}>
      <View style={styles.infoBanner}>
        <Wind color={theme.colors.neonCyan} size={16} />
        <Text style={styles.infoBannerText}>
          25 rutinas guiadas por categoría con animaciones. Inicia al instante, guarda una copia editable o crea la tuya personalizada / con IA.
        </Text>
      </View>

      {/* Personal Routines + Create Custom / AI */}
      <View style={styles.personalHeader}>
        <Text style={styles.sectionTitle}>MIS RUTINAS DE ESTIRAMIENTO</Text>
        <View style={styles.personalBtnsRow}>
          <TouchableOpacity
            style={styles.aiCreateBtn}
            onPress={() =>
              navigation.navigate('CreateRoutine', {
                routineType: 'Stretching',
                openAiModal: true,
              })
            }
            activeOpacity={0.85}
          >
            <BrainCircuit color={theme.colors.obsidian} size={13} />
            <Text style={styles.aiCreateBtnText}>Con IA</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.newPersonalBtn}
            onPress={() =>
              navigation.navigate('CreateRoutine', { routineType: 'Stretching' })
            }
            activeOpacity={0.85}
          >
            <Plus color={theme.colors.neonCyan} size={13} />
            <Text style={styles.newPersonalBtnText}>Personalizada</Text>
          </TouchableOpacity>
        </View>
      </View>

      {personalStretchingRoutines.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>
            Aún no tienes rutinas personales de estiramiento. Crea una personalizada, genera una con IA o clona cualquier plantilla de abajo.
          </Text>
        </View>
      ) : (
        personalStretchingRoutines.map((r) => (
          <View key={r.id} style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.purposePill}>
                <Text style={styles.purposePillText}>
                  {r.isAiGenerated ? 'GENERADA CON IA' : 'PERSONALIZADA'}
                </Text>
              </View>
              <Text style={styles.metaMono}>
                {r.exerciseCount ?? r.exercises?.length ?? 0} posturas • {r.difficultyLevel || 'Principiante'}
              </Text>
            </View>
            <Text style={styles.cardTitle}>{r.name}</Text>
            {Boolean(r.description) && <Text style={styles.cardDesc}>{r.description}</Text>}
            <View style={styles.cardActions}>
              <TouchableOpacity
                style={styles.startBtn}
                onPress={() => startGuidedSession(r)}
              >
                <Play color={theme.colors.obsidian} size={14} fill={theme.colors.obsidian} />
                <Text style={styles.startBtnText}>Iniciar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.cloneBtn}
                onPress={() =>
                  navigation.navigate('CreateRoutine', {
                    routineId: r.id,
                    routineType: 'Stretching',
                  })
                }
              >
                <Text style={styles.cloneBtnText}>Editar</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}

      {/* Category Filter Pills */}
      <Text style={[styles.sectionTitle, { marginTop: 10 }]}>
        RUTINAS POR CATEGORÍA ({filteredTemplates.length})
      </Text>

      {!isLoading && categories.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat.label;
            return (
              <TouchableOpacity
                key={cat.label}
                style={[styles.categoryPill, active && styles.categoryPillActive]}
                onPress={() => setSelectedCategory(cat.label)}
                activeOpacity={0.8}
              >
                <Text style={[styles.categoryPillText, active && styles.categoryPillTextActive]}>
                  {cat.label} ({cat.count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {isLoading ? (
        <View style={{ gap: 12 }}>
          <Skeleton width="100%" height={120} borderRadius={16} />
          <Skeleton width="100%" height={120} borderRadius={16} />
          <Skeleton width="100%" height={120} borderRadius={16} />
        </View>
      ) : isError && templates.length === 0 ? (
        <ErrorState
          compact
          title="No se pudieron cargar las plantillas"
          onRetry={() => refetch()}
        />
      ) : (
        filteredTemplates.map((tpl) => {
          const { label: purposeLabel, key: templateKey } = parseTemplatePurpose(tpl.purpose);
          const totalHoldMins = Math.max(
            1,
            Math.round(
              (tpl.exercises || []).reduce((acc, e) => acc + (e.sets || 1) * (e.reps || 30), 0) / 60
            )
          );
          const firstEx = getExerciseDetails(tpl.exercises?.[0]);
          const previewThumb = firstEx?.thumbUrl || firstEx?.gifUrl;

          return (
            <View key={tpl.id} style={styles.card}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setPreviewRoutine(tpl)}
                style={{ gap: 8 }}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.purposePill}>
                    <Text style={styles.purposePillText}>{purposeLabel.toUpperCase()}</Text>
                  </View>
                  <Text style={styles.metaMono}>
                    {tpl.exercises?.length || 0} posturas • ~{totalHoldMins} min
                  </Text>
                </View>

                <View style={styles.cardTitleRow}>
                  {Boolean(previewThumb) && (
                    <Image
                      source={{ uri: previewThumb }}
                      style={styles.cardThumb}
                      contentFit="contain"
                    />
                  )}
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.cardTitle}>{tpl.name}</Text>
                    {Boolean(tpl.description) && (
                      <Text style={styles.cardDesc} numberOfLines={2}>
                        {tpl.description}
                      </Text>
                    )}
                  </View>
                </View>
              </TouchableOpacity>

              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={styles.startBtn}
                  onPress={() => startGuidedSession(tpl)}
                  activeOpacity={0.85}
                >
                  <Play color={theme.colors.obsidian} size={14} fill={theme.colors.obsidian} />
                  <Text style={styles.startBtnText}>Iniciar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.iconActionBtn}
                  onPress={() => setPreviewRoutine(tpl)}
                  activeOpacity={0.8}
                >
                  <List color={theme.colors.text} size={14} />
                  <Text style={styles.iconActionText}>Posturas</Text>
                </TouchableOpacity>

                {Boolean(templateKey) && (
                  <TouchableOpacity
                    style={styles.cloneBtn}
                    onPress={() => cloneMutation.mutate(templateKey)}
                    disabled={cloneMutation.isPending}
                    activeOpacity={0.8}
                  >
                    {cloneMutation.isPending && cloneMutation.variables === templateKey ? (
                      <ActivityIndicator size="small" color={theme.colors.neonCyan} />
                    ) : (
                      <>
                        <Copy color={theme.colors.neonCyan} size={14} />
                        <Text style={styles.cloneBtnText}>Clonar</Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })
      )}

      {/* Routine Exercises Preview Modal */}
      <Modal
        visible={Boolean(previewRoutine)}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setPreviewRoutine(null)}
      >
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.purposePillText}>
                {parseTemplatePurpose(previewRoutine?.purpose).label.toUpperCase()}
              </Text>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {previewRoutine?.name}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setPreviewRoutine(null)} style={{ padding: 6 }}>
              <X color={theme.colors.mutedText} size={22} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.previewListContent}>
            {Boolean(previewRoutine?.description) && (
              <Text style={styles.cardDesc}>{previewRoutine?.description}</Text>
            )}

            {(previewRoutine?.exercises || []).map((item, idx) => {
              const ex = getExerciseDetails(item);
              const imgUri = ex?.thumbUrl || ex?.gifUrl;
              return (
                <View key={`${item.exerciseId}_${idx}`} style={styles.previewRow}>
                  <View style={styles.previewImgBox}>
                    {imgUri ? (
                      <Image
                        source={{ uri: imgUri }}
                        style={styles.previewImg}
                        contentFit="contain"
                        autoplay={true}
                      />
                    ) : (
                      <Wind color={theme.colors.neonCyan} size={20} />
                    )}
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.previewRowName}>
                      {idx + 1}. {ex?.name || 'Estiramiento'}
                    </Text>
                    <Text style={styles.metaMono}>
                      {[translateBodyPart(ex?.bodyPart), translateMuscle(ex?.muscle)]
                        .filter(Boolean)
                        .join(' • ')}
                    </Text>
                  </View>
                  <View style={styles.durationChip}>
                    <Clock color={theme.colors.neonCyan} size={11} />
                    <Text style={styles.durationChipText}>{item.reps || 30}s</Text>
                  </View>
                </View>
              );
            })}
          </ScrollView>

          <View style={styles.previewFooter}>
            {Boolean(parseTemplatePurpose(previewRoutine?.purpose).key) && (
              <TouchableOpacity
                style={styles.cloneBtn}
                onPress={() => {
                  const key = parseTemplatePurpose(previewRoutine?.purpose).key;
                  if (key) cloneMutation.mutate(key);
                }}
                disabled={cloneMutation.isPending}
              >
                <Copy color={theme.colors.neonCyan} size={16} />
                <Text style={styles.cloneBtnText}>Copia editable</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.startBtn}
              onPress={() => previewRoutine && startGuidedSession(previewRoutine)}
            >
              <Play color={theme.colors.obsidian} size={16} fill={theme.colors.obsidian} />
              <Text style={styles.startBtnText}>Iniciar ahora</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>

      {/* Guided Stretching Player Modal */}
      <Modal
        visible={Boolean(activeRoutine)}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setActiveRoutine(null)}
      >
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.purposePillText}>SESIÓN DE ESTIRAMIENTO</Text>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {activeRoutine?.name}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setActiveRoutine(null)} style={{ padding: 6 }}>
              <X color={theme.colors.mutedText} size={22} />
            </TouchableOpacity>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
          </View>

          <ScrollView contentContainerStyle={styles.playerContent}>
            <Text style={styles.progressCounter}>
              POSTURA {currentIdx + 1} DE {totalExercisesCount}
            </Text>

            <View style={styles.mediaWrap}>
              {currentStretchDetails?.gifUrl || currentStretchDetails?.thumbUrl ? (
                <Image
                  source={{ uri: currentStretchDetails.gifUrl || currentStretchDetails.thumbUrl }}
                  style={styles.stretchImage}
                  contentFit="contain"
                  autoplay={true}
                />
              ) : (
                <View style={styles.mediaEmptyBox}>
                  <Wind color={theme.colors.neonCyan} size={36} />
                  <Text style={styles.metaMono}>Animación no disponible aún</Text>
                </View>
              )}
            </View>

            <Text style={styles.stretchName}>
              {currentStretchDetails?.name || 'Estiramiento'}
            </Text>
            <Text style={styles.stretchMuscle}>
              {[
                translateBodyPart(currentStretchDetails?.bodyPart),
                translateMuscle(currentStretchDetails?.muscle),
              ]
                .filter(Boolean)
                .join(' • ')}
            </Text>

            <View style={styles.timerBox}>
              <Text style={styles.timerValue}>{secondsLeft}s</Text>
              <Text style={styles.timerSub}>MANTÉN LA POSTURA Y RESPIRA</Text>
              <TouchableOpacity
                style={styles.addTimeBtn}
                onPress={() => setSecondsLeft((s) => s + 15)}
                activeOpacity={0.8}
              >
                <Text style={styles.addTimeBtnText}>+15s</Text>
              </TouchableOpacity>
            </View>

            {Boolean(currentStretchDetails?.instructions) && (
              <View style={styles.instructionsCard}>
                <Text style={styles.instructionsText}>
                  {currentStretchDetails?.instructions}
                </Text>
              </View>
            )}

            <View style={styles.playerActions}>
              <TouchableOpacity
                style={[styles.navIconBtn, currentIdx === 0 && { opacity: 0.4 }]}
                onPress={handlePrevStretch}
                disabled={currentIdx === 0}
              >
                <SkipBack color={theme.colors.text} size={18} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cloneBtn}
                onPress={() => setIsPaused((p) => !p)}
              >
                {isPaused ? (
                  <Play color={theme.colors.neonCyan} size={18} />
                ) : (
                  <Pause color={theme.colors.neonCyan} size={18} />
                )}
                <Text style={styles.cloneBtnText}>{isPaused ? 'Reanudar' : 'Pausar'}</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.startBtn} onPress={handleNextStretch}>
                {currentIdx + 1 < totalExercisesCount ? (
                  <>
                    <SkipForward color={theme.colors.obsidian} size={18} />
                    <Text style={styles.startBtnText}>Siguiente</Text>
                  </>
                ) : (
                  <>
                    <CheckCircle2 color={theme.colors.obsidian} size={18} />
                    <Text style={styles.startBtnText}>Finalizar</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {Boolean(nextStretchDetails) && (
              <View style={styles.nextUpCard}>
                <Text style={styles.nextUpLabel}>SIGUIENTE POSTURA</Text>
                <Text style={styles.nextUpName} numberOfLines={1}>
                  {nextStretchDetails?.name} ({nextStretch?.reps || 30}s)
                </Text>
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      gap: 14,
    },
    infoBanner: {
      flexDirection: 'row',
      gap: 10,
      backgroundColor: 'rgba(0, 240, 255, 0.06)',
      borderWidth: 1,
      borderColor: 'rgba(0, 240, 255, 0.25)',
      borderRadius: 14,
      padding: 12,
    },
    infoBannerText: {
      flex: 1,
      fontFamily: 'Geist_400Regular',
      fontSize: 12,
      color: colors.mutedText,
      lineHeight: 17,
    },
    sectionTitle: {
      fontFamily: 'JetBrainsMono_500Medium',
      fontSize: 11,
      color: colors.mutedText,
      letterSpacing: 0.9,
    },
    categoryScroll: {
      gap: 8,
      paddingVertical: 2,
    },
    categoryPill: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 999,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderGlow,
    },
    categoryPillActive: {
      backgroundColor: colors.neonCyan,
      borderColor: colors.neonCyan,
    },
    categoryPillText: {
      fontFamily: 'Geist_600SemiBold',
      fontSize: 12,
      color: colors.mutedText,
    },
    categoryPillTextActive: {
      color: colors.obsidian,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.borderGlow,
      padding: 16,
      gap: 10,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    cardThumb: {
      width: 56,
      height: 56,
      borderRadius: 12,
      backgroundColor: '#FFFFFF',
    },
    purposePill: {
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 999,
      backgroundColor: 'rgba(0, 240, 255, 0.1)',
      borderWidth: 1,
      borderColor: 'rgba(0, 240, 255, 0.3)',
    },
    purposePillText: {
      fontFamily: 'JetBrainsMono_500Medium',
      fontSize: 10,
      color: colors.neonCyan,
      letterSpacing: 0.7,
    },
    metaMono: {
      fontFamily: 'JetBrainsMono_400Regular',
      fontSize: 11,
      color: colors.mutedText,
    },
    cardTitle: {
      fontFamily: 'Geist_700Bold',
      fontSize: 16,
      color: colors.text,
    },
    cardDesc: {
      fontFamily: 'Geist_400Regular',
      fontSize: 13,
      color: colors.mutedText,
      lineHeight: 19,
    },
    cardActions: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 2,
    },
    startBtn: {
      flex: 1.2,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: colors.neonCyan,
      borderRadius: 12,
      paddingVertical: 11,
    },
    startBtnText: {
      fontFamily: 'Geist_700Bold',
      fontSize: 13,
      color: colors.obsidian,
    },
    iconActionBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      backgroundColor: colors.surfaceLight,
      borderWidth: 1,
      borderColor: colors.borderGlow,
      borderRadius: 12,
      paddingVertical: 11,
    },
    iconActionText: {
      fontFamily: 'Geist_600SemiBold',
      fontSize: 12,
      color: colors.text,
    },
    cloneBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: colors.surfaceLight,
      borderWidth: 1,
      borderColor: colors.borderGlow,
      borderRadius: 12,
      paddingVertical: 11,
    },
    cloneBtnText: {
      fontFamily: 'Geist_600SemiBold',
      fontSize: 13,
      color: colors.neonCyan,
    },
    personalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 2,
      gap: 8,
    },
    personalBtnsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    aiCreateBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: colors.neonCyan,
    },
    aiCreateBtnText: {
      fontFamily: 'Geist_700Bold',
      fontSize: 12,
      color: colors.obsidian,
    },
    newPersonalBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.neonCyan,
      backgroundColor: 'rgba(0, 240, 255, 0.08)',
    },
    newPersonalBtnText: {
      fontFamily: 'Geist_600SemiBold',
      fontSize: 12,
      color: colors.neonCyan,
    },
    emptyCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.borderGlow,
      padding: 16,
    },
    emptyText: {
      fontFamily: 'Geist_400Regular',
      fontSize: 13,
      color: colors.mutedText,
      lineHeight: 19,
    },
    modalSafe: {
      flex: 1,
      backgroundColor: colors.obsidian,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderGlow,
    },
    modalTitle: {
      fontFamily: 'Geist_700Bold',
      fontSize: 18,
      color: colors.text,
      marginTop: 2,
    },
    previewListContent: {
      padding: 16,
      gap: 10,
    },
    previewRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.borderGlow,
      padding: 10,
    },
    previewImgBox: {
      width: 56,
      height: 50,
      borderRadius: 10,
      backgroundColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    previewImg: {
      width: 56,
      height: 50,
    },
    previewRowName: {
      fontFamily: 'Geist_600SemiBold',
      fontSize: 14,
      color: colors.text,
    },
    durationChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 999,
      backgroundColor: 'rgba(0, 240, 255, 0.1)',
      borderWidth: 1,
      borderColor: 'rgba(0, 240, 255, 0.25)',
    },
    durationChipText: {
      fontFamily: 'JetBrainsMono_500Medium',
      fontSize: 11,
      color: colors.neonCyan,
    },
    previewFooter: {
      flexDirection: 'row',
      gap: 10,
      padding: 16,
      borderTopWidth: 1,
      borderTopColor: colors.borderGlow,
    },
    progressTrack: {
      height: 3,
      backgroundColor: colors.surfaceLight,
      width: '100%',
    },
    progressFill: {
      height: 3,
      backgroundColor: colors.neonCyan,
    },
    playerContent: {
      padding: 20,
      alignItems: 'center',
      gap: 14,
    },
    progressCounter: {
      fontFamily: 'JetBrainsMono_500Medium',
      fontSize: 11,
      color: colors.mutedText,
      letterSpacing: 1,
    },
    mediaWrap: {
      width: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#FFFFFF',
      borderRadius: 20,
      padding: 12,
      borderWidth: 1,
      borderColor: colors.borderGlow,
    },
    stretchImage: {
      width: '100%',
      height: 220,
      borderRadius: 12,
    },
    mediaEmptyBox: {
      width: '100%',
      height: 180,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.surfaceLight,
      borderRadius: 12,
    },
    stretchName: {
      fontFamily: 'Geist_700Bold',
      fontSize: 21,
      color: colors.text,
      textAlign: 'center',
    },
    stretchMuscle: {
      fontFamily: 'JetBrainsMono_500Medium',
      fontSize: 12,
      color: colors.neonCyan,
    },
    timerBox: {
      width: '100%',
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.borderGlow,
      paddingVertical: 18,
      alignItems: 'center',
      gap: 4,
    },
    timerValue: {
      fontFamily: 'JetBrainsMono_600SemiBold',
      fontSize: 44,
      color: colors.neonCyan,
    },
    timerSub: {
      fontFamily: 'JetBrainsMono_400Regular',
      fontSize: 10,
      color: colors.mutedText,
      letterSpacing: 0.9,
    },
    addTimeBtn: {
      marginTop: 6,
      paddingHorizontal: 14,
      paddingVertical: 5,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.borderGlow,
      backgroundColor: colors.surfaceLight,
    },
    addTimeBtnText: {
      fontFamily: 'JetBrainsMono_500Medium',
      fontSize: 11,
      color: colors.neonCyan,
    },
    instructionsCard: {
      width: '100%',
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.borderGlow,
      padding: 16,
    },
    instructionsText: {
      fontFamily: 'Geist_400Regular',
      fontSize: 14,
      color: colors.text,
      lineHeight: 22,
    },
    playerActions: {
      flexDirection: 'row',
      width: '100%',
      gap: 10,
      marginTop: 4,
    },
    navIconBtn: {
      width: 48,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceLight,
      borderWidth: 1,
      borderColor: colors.borderGlow,
      borderRadius: 12,
    },
    nextUpCard: {
      width: '100%',
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.borderGlow,
      paddingHorizontal: 14,
      paddingVertical: 10,
      gap: 2,
    },
    nextUpLabel: {
      fontFamily: 'JetBrainsMono_500Medium',
      fontSize: 10,
      color: colors.mutedText,
      letterSpacing: 0.8,
    },
    nextUpName: {
      fontFamily: 'Geist_600SemiBold',
      fontSize: 13,
      color: colors.text,
    },
  });

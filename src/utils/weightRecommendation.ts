import type { Exercise } from '../services/gym.service';

export interface WeightRecommendation {
  weight: number;
  rationale: string;
  isBodyweight: boolean;
  suggestedSets: number;
  suggestedReps: number;
}

export interface ExerciseLoadBreakdown {
  category: 'barbell' | 'dumbbell' | 'machine' | 'kettlebell' | 'bodyweight';
  stepKg: number;
  shortLabel: string;
  detailLabel: string;
  platesPerSide?: number[];
}

const STANDARD_PLATES_KG = [20, 15, 10, 5, 2.5, 1.25];

function computePlatesPerSide(perSideKg: number): number[] {
  const plates: number[] = [];
  let remaining = Math.round(perSideKg * 100) / 100;
  for (const plate of STANDARD_PLATES_KG) {
    while (remaining >= plate - 0.01) {
      plates.push(plate);
      remaining = Math.round((remaining - plate) * 100) / 100;
    }
  }
  return plates;
}

function formatPlatesList(plates: number[]): string {
  if (plates.length === 0) return '';
  const counts = new Map<number, number>();
  for (const p of plates) {
    counts.set(p, (counts.get(p) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([p, qty]) => (qty > 1 ? `${qty}×${p}kg` : `${p}kg`))
    .join(' + ');
}

/**
 * Translates a numeric weight (kg) into an immediately understandable gym instruction:
 * - Barbell: bar weight + exact plates to load on EACH side
 * - Dumbbell: exact dumbbell weight to grab in EACH hand
 * - Machine / Cable: stack/selector weight
 * - Bodyweight: no external load
 */
export function describeExerciseLoad(
  exercise: Partial<Exercise> | undefined | null,
  weightKg: number,
  barWeightKg = 20
): ExerciseLoadBreakdown {
  const eq = normalize(exercise?.equipment);
  const name = normalize(exercise?.name);
  const safeWeight = Math.max(0, Number(weightKg) || 0);

  if (
    eq === 'body weight' ||
    eq === 'bodyweight' ||
    eq === 'none' ||
    (safeWeight === 0 && !eq.includes('barbell') && !eq.includes('dumbbell') && !eq.includes('machine') && !eq.includes('cable'))
  ) {
    return {
      category: 'bodyweight',
      stepKg: 2.5,
      shortLabel: safeWeight > 0 ? `Lastrado +${safeWeight} kg` : 'Peso corporal',
      detailLabel: safeWeight > 0
        ? `Peso corporal + ${safeWeight} kg de lastre`
        : 'Sin discos ni mancuernas (peso corporal)',
    };
  }

  if (eq.includes('dumbbell') || eq.includes('mancuerna') || name.includes('dumbbell') || name.includes('mancuerna')) {
    return {
      category: 'dumbbell',
      stepKg: 2,
      shortLabel: `${safeWeight} kg c/mano`,
      detailLabel: safeWeight > 0
        ? `Mancuerna de ${safeWeight} kg en cada mano (${safeWeight * 2} kg total)`
        : 'Elige el peso de cada mancuerna',
    };
  }

  if (eq.includes('kettlebell') || name.includes('kettlebell')) {
    return {
      category: 'kettlebell',
      stepKg: 2,
      shortLabel: `Pesa rusa ${safeWeight} kg`,
      detailLabel: `Usa una kettlebell de ${safeWeight} kg`,
    };
  }

  if (
    eq.includes('barbell') ||
    eq.includes('barra') ||
    eq.includes('smith') ||
    eq.includes('olympic')
  ) {
    const effectiveBar = eq.includes('smith') ? 15 : barWeightKg;
    if (safeWeight <= effectiveBar) {
      return {
        category: 'barbell',
        stepKg: 2.5,
        shortLabel: `Solo barra (${effectiveBar}kg)`,
        detailLabel: `Usa solo la barra (${effectiveBar} kg, sin discos a los lados)`,
        platesPerSide: [],
      };
    }

    const perSide = (safeWeight - effectiveBar) / 2;
    const plates = computePlatesPerSide(perSide);
    const formatted = formatPlatesList(plates);
    return {
      category: 'barbell',
      stepKg: 2.5,
      shortLabel: formatted ? `${formatted} c/lado` : `${perSide.toFixed(1)}kg c/lado`,
      detailLabel: formatted
        ? `Barra ${effectiveBar}kg + ${formatted} de cada lado`
        : `Barra ${effectiveBar}kg + ${perSide.toFixed(1)}kg de cada lado`,
      platesPerSide: plates,
    };
  }

  return {
    category: 'machine',
    stepKg: 2.5,
    shortLabel: `Máquina: ${safeWeight} kg`,
    detailLabel: `Coloca ${safeWeight} kg en la máquina o polea`,
  };
}

/**
 * Normalizes text to assist in keyword matching
 */
const normalize = (text?: string): string => {
  return (text || '').toLowerCase().trim();
};

/**
 * Calculates a biomechanically-sound recommended starting weight based on:
 * - User body weight (kg)
 * - User height (m)
 * - Exercise target muscle, body part, equipment, and movement type
 * - Routine difficulty level ('Beginner' | 'Intermediate' | 'Advanced')
 */
export function calculateRecommendedWeight(
  exercise: Partial<Exercise>,
  userWeightKg = 70,
  userHeightM = 1.75,
  difficultyLevel: 'Beginner' | 'Intermediate' | 'Advanced' = 'Beginner'
): WeightRecommendation {
  const safeWeight = userWeightKg > 20 && userWeightKg < 300 ? userWeightKg : 70;
  const safeHeight = userHeightM > 1.0 && userHeightM < 2.5 ? userHeightM : 1.75;

  const eq = normalize(exercise.equipment);
  const name = normalize(exercise.name);
  const muscle = normalize(exercise.muscle || exercise.targetMuscleGroup);
  const bodyPart = normalize(exercise.bodyPart);

  // Difficulty multiplier
  const diffMultiplier = 
    difficultyLevel === 'Advanced' ? 1.25 :
    difficultyLevel === 'Intermediate' ? 1.0 :
    0.75; // Beginner

  // Height / leverage adjustment (taller lifters have longer levers)
  const leverageFactor = Math.min(1.1, Math.max(0.9, (safeHeight / 1.75) * 0.95 + 0.05));

  // 1. Bodyweight exercises
  if (
    eq === 'body weight' || 
    eq === 'bodyweight' || 
    eq === 'none' ||
    name.includes('push up') || 
    name.includes('pull up') || 
    name.includes('chin up') || 
    name.includes('crunch') ||
    name.includes('plank') ||
    name.includes('burpee') ||
    name.includes('dip') && !eq.includes('machine')
  ) {
    return {
      weight: 0,
      rationale: 'Peso corporal base',
      isBodyweight: true,
      suggestedSets: 3,
      suggestedReps: 12,
    };
  }

  let baseWeight = 0;
  let isDumbbell = false;

  // 2. Barbell Exercises (Multiarticular & Isolation)
  if (eq.includes('barbell') || eq.includes('smith')) {
    if (name.includes('squat') || name.includes('sentadilla')) {
      baseWeight = safeWeight * 0.65;
    } else if (name.includes('deadlift') || name.includes('peso muerto')) {
      baseWeight = safeWeight * 0.75;
    } else if (name.includes('bench press') || name.includes('press banca') || (bodyPart.includes('chest') && name.includes('press'))) {
      baseWeight = safeWeight * 0.50;
    } else if (name.includes('overhead press') || name.includes('military') || name.includes('militar')) {
      baseWeight = safeWeight * 0.32;
    } else if (name.includes('row') || name.includes('remo')) {
      baseWeight = safeWeight * 0.45;
    } else if (name.includes('hip thrust')) {
      baseWeight = safeWeight * 0.70;
    } else if (muscle.includes('bicep') || name.includes('curl')) {
      baseWeight = safeWeight * 0.22;
    } else {
      baseWeight = safeWeight * 0.35;
    }

    baseWeight = baseWeight * diffMultiplier * leverageFactor;
    // Standard Olympic bar minimum is 15kg or 20kg
    const minBarbell = difficultyLevel === 'Beginner' ? 15 : 20;
    baseWeight = Math.max(minBarbell, baseWeight);
    // Round to nearest 2.5 kg
    const rounded = Math.round(baseWeight / 2.5) * 2.5;

    return {
      weight: rounded,
      rationale: `Sugerido para barra (${difficultyLevel})`,
      isBodyweight: false,
      suggestedSets: 4,
      suggestedReps: 8,
    };
  }

  // 3. Dumbbell Exercises (Peso por mancuerna)
  if (eq.includes('dumbbell') || eq.includes('mancuerna')) {
    isDumbbell = true;
    if (name.includes('bench') || (bodyPart.includes('chest') && name.includes('press'))) {
      baseWeight = safeWeight * 0.18;
    } else if (name.includes('shoulder press') || name.includes('hombro')) {
      baseWeight = safeWeight * 0.14;
    } else if (name.includes('row') || name.includes('remo')) {
      baseWeight = safeWeight * 0.18;
    } else if (name.includes('lateral raise') || name.includes('elevacion') || name.includes('fly') || name.includes('pajaro')) {
      baseWeight = safeWeight * 0.06;
    } else if (muscle.includes('bicep') || name.includes('curl')) {
      baseWeight = safeWeight * 0.10;
    } else if (muscle.includes('tricep') || name.includes('extension')) {
      baseWeight = safeWeight * 0.09;
    } else if (name.includes('lunge') || name.includes('squat')) {
      baseWeight = safeWeight * 0.16;
    } else {
      baseWeight = safeWeight * 0.10;
    }

    baseWeight = baseWeight * diffMultiplier;
    // Round to nearest 2 kg for dumbbells, minimum 2 kg
    const rounded = Math.max(2, Math.round(baseWeight / 2) * 2);

    return {
      weight: rounded,
      rationale: `Por mancuerna (${difficultyLevel})`,
      isBodyweight: false,
      suggestedSets: 3,
      suggestedReps: 10,
    };
  }

  // 4. Cable & Machine Exercises
  if (eq.includes('cable') || eq.includes('machine') || eq.includes('polea') || eq.includes('leverage')) {
    if (name.includes('leg press') || name.includes('prensa')) {
      baseWeight = safeWeight * 1.0;
    } else if (name.includes('lat pulldown') || name.includes('jalon') || name.includes('pulldown')) {
      baseWeight = safeWeight * 0.45;
    } else if (name.includes('cable row') || name.includes('seated row')) {
      baseWeight = safeWeight * 0.40;
    } else if (name.includes('chest press') || (bodyPart.includes('chest') && name.includes('press'))) {
      baseWeight = safeWeight * 0.40;
    } else if (name.includes('leg extension') || name.includes('extension')) {
      baseWeight = safeWeight * 0.35;
    } else if (name.includes('leg curl') || name.includes('femoral')) {
      baseWeight = safeWeight * 0.30;
    } else if (name.includes('tricep') || name.includes('pushdown')) {
      baseWeight = safeWeight * 0.22;
    } else if (name.includes('face pull')) {
      baseWeight = safeWeight * 0.18;
    } else if (name.includes('crossover') || name.includes('cable fly')) {
      baseWeight = safeWeight * 0.12;
    } else {
      baseWeight = safeWeight * 0.30;
    }

    baseWeight = baseWeight * diffMultiplier;
    const rounded = Math.max(5, Math.round(baseWeight / 2.5) * 2.5);

    return {
      weight: rounded,
      rationale: `Sugerido para máquina/polea (${difficultyLevel})`,
      isBodyweight: false,
      suggestedSets: 3,
      suggestedReps: 12,
    };
  }

  // 5. Kettlebell / Other
  if (eq.includes('kettlebell')) {
    baseWeight = Math.max(4, Math.round((safeWeight * 0.14 * diffMultiplier) / 2) * 2);
    return {
      weight: baseWeight,
      rationale: `Sugerido kettlebell (${difficultyLevel})`,
      isBodyweight: false,
      suggestedSets: 3,
      suggestedReps: 12,
    };
  }

  // Fallback generic calculation
  const fallbackWeight = Math.max(5, Math.round((safeWeight * 0.25 * diffMultiplier) / 2.5) * 2.5);
  return {
    weight: fallbackWeight,
    rationale: `Estimado según peso corporal (${difficultyLevel})`,
    isBodyweight: false,
    suggestedSets: 3,
    suggestedReps: 10,
  };
}

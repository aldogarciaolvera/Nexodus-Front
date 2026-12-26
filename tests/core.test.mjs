import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, handleResponse, normalizeErrorMessage } from '../src/services/apiErrors.ts';
import { describeExerciseLoad } from '../src/utils/weightRecommendation.ts';
import { calculateNutritionTargets } from '../src/utils/nutritionCalculator.ts';

test('handleResponse prioritizes RFC 7807 ProblemDetails.detail over title', async () => {
  const mockResponse = new Response(
    JSON.stringify({
      status: 409,
      title: 'Conflict',
      detail: 'El correo electrónico ya está registrado.',
      instance: '/api/auth/register',
    }),
    { status: 409, headers: { 'Content-Type': 'application/problem+json' } }
  );

  await assert.rejects(
    () => handleResponse(mockResponse),
    (err) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.status, 409);
      assert.equal(err.message, 'El correo electrónico ya está registrado.');
      return true;
    }
  );
});

test('handleResponse extracts Retry-After header on 429 rate limit responses', async () => {
  const mockResponse = new Response(
    JSON.stringify({
      status: 429,
      title: 'Too Many Requests',
      detail: 'Has superado el límite de peticiones permitido.',
    }),
    { status: 429, headers: { 'Retry-After': '45' } }
  );

  await assert.rejects(
    () => handleResponse(mockResponse),
    (err) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.status, 429);
      assert.equal(err.retryAfterSeconds, 45);
      assert.ok(err.message.includes('45'));
      return true;
    }
  );
});

test('normalizeErrorMessage hides C# stack traces and HTML error pages', () => {
  assert.equal(
    normalizeErrorMessage('System.Exception at Microsoft.AspNetCore.Builder'),
    'El servidor encontró un error interno al procesar la solicitud.'
  );
  assert.equal(
    normalizeErrorMessage('<!DOCTYPE html><html><body>502 Bad Gateway</body></html>'),
    'El servidor no está disponible en este momento. Por favor, intenta más tarde.'
  );
});

test('describeExerciseLoad breaks down barbell plates per side', () => {
  const result = describeExerciseLoad({ equipment: 'barbell', name: 'Bench Press' }, 60);
  assert.equal(result.category, 'barbell');
  assert.equal(result.stepKg, 2.5);
  assert.ok(result.detailLabel.includes('20'));
});

test('describeExerciseLoad breaks down dumbbell load per hand', () => {
  const result = describeExerciseLoad({ equipment: 'dumbbell', name: 'Bicep Curl' }, 12);
  assert.equal(result.category, 'dumbbell');
  assert.ok(result.detailLabel.includes('12'));
  assert.ok(result.detailLabel.includes('24'));
});

test('describeExerciseLoad returns bodyweight category for bodyweight exercises', () => {
  const result = describeExerciseLoad({ equipment: 'body weight', name: 'Push Up' }, 0);
  assert.equal(result.category, 'bodyweight');
});

test('calculateNutritionTargets produces consistent positive macros', () => {
  const targets = calculateNutritionTargets({
    weightKg: 75,
    heightCm: 178,
    age: 26,
    sex: 'male',
    activityLevel: 'moderate',
    goal: 'muscle_gain',
  });
  assert.ok(targets.targetCalories > 2000);
  assert.ok(targets.proteinGrams > 100);
  assert.ok(targets.carbsGrams > 150);
  assert.ok(targets.fatGrams > 40);
  assert.ok(targets.waterTargetMl >= 2000);
});

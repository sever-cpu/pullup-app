/**
 * Vertiq — Program Engine: the exercise library.
 *
 * Phase 0, Step 1. A static, typed catalogue of every movement the engine can
 * prescribe. Track logic (tracks.ts) and the generator (engine.ts) select from
 * this catalogue; nothing here has behavior beyond a lookup helper.
 *
 * Grounded in established pull-up methodology — the beginner chain
 * (hang → scapular → eccentric → assisted → row → strict), periodized volume
 * work, and weighted progression for advanced lifters. See Program-Engine-Spec
 * §6 and the research notes captured with it.
 *
 * Regression/progression links form chains the adaptive engine walks up and
 * down (Spec §8). Every regressionId / progressionId below must reference a
 * real id in this file — enforced by engine.test.ts.
 */

import type { Exercise } from './types';

/**
 * The catalogue, keyed by id.
 *
 * Design notes:
 * - The vertical pulling chain runs:
 *     dead_hang → active_hang → scapular_pull → negative_pullup
 *       → band_pullup → strict_pullup → tempo_pullup → weighted_pullup
 *       → archer_pullup
 * - Rows are a parallel horizontal chain: incline_row → australian_row
 *     → feet_elevated_row.
 * - The core pull-up variations (strict/chin/neutral/tempo/band/foot-assisted)
 *   carry NO injury contraindications: when a user's injury conflicts with
 *   pulling itself, the track opens conservatively (Spec §12) rather than the
 *   engine deleting the sport's main movement.
 * - `equipment: []` means bodyweight only — works for every user, including
 *   Standard-path users assumed to have just a bar.
 */
const EXERCISE_LIST: Exercise[] = [
  // ── Hang ────────────────────────────────────────────────────────────────
  {
    id: 'dead_hang',
    name: 'Dead Hang',
    description:
      'A passive hang from the bar with straight arms — builds grip endurance and bar tolerance.',
    category: 'hang',
    metric: 'hold',
    equipment: ['bar'],
    contraindicatedBy: [],
    addresses: ['bottom'],
    progressionId: 'active_hang',
    formCues: [
      'Full grip, thumbs around the bar',
      'Arms straight, let the shoulders relax up',
      'Breathe steadily — do not hold your breath',
    ],
  },
  {
    id: 'active_hang',
    name: 'Active Hang',
    description:
      'A hang with the shoulder blades pulled down and back — the start position of every pull-up.',
    category: 'hang',
    metric: 'hold',
    equipment: ['bar'],
    contraindicatedBy: [],
    addresses: ['bottom'],
    regressionId: 'dead_hang',
    progressionId: 'scapular_pull',
    formCues: [
      'Pull the shoulders down away from the ears',
      'Keep arms straight — the movement is at the shoulder blades',
      'Ribs down, light brace through the trunk',
    ],
  },

  // ── Scapular ────────────────────────────────────────────────────────────
  {
    id: 'scapular_pull',
    name: 'Scapular Pull-Up',
    description:
      'A short pull driven only by the shoulder blades, arms staying straight — the foundation of pulling strength.',
    category: 'scapular',
    metric: 'reps',
    equipment: ['bar'],
    contraindicatedBy: [],
    addresses: ['bottom'],
    regressionId: 'active_hang',
    progressionId: 'negative_pullup',
    formCues: [
      'Arms stay straight the whole time',
      'Draw the shoulder blades down and together',
      'Lift the chest slightly — pause at the top',
    ],
  },

  // ── Eccentric ───────────────────────────────────────────────────────────
  {
    id: 'negative_pullup',
    name: 'Negative Pull-Up',
    description:
      'Start at the top and lower under control — overloads the lowering phase to build pulling strength.',
    category: 'eccentric',
    metric: 'reps',
    equipment: ['bar'],
    contraindicatedBy: ['elbow'],
    addresses: [],
    regressionId: 'scapular_pull',
    progressionId: 'band_pullup',
    formCues: [
      'Jump or step to the top, chin over the bar',
      'Lower for a slow 3–5 second count',
      'Stay tight — resist all the way to a dead hang',
    ],
  },
  {
    id: 'negative_chinup',
    name: 'Negative Chin-Up',
    description:
      'A negative with an underhand grip — slightly more biceps, a useful variation of the eccentric.',
    category: 'eccentric',
    metric: 'reps',
    equipment: ['bar'],
    contraindicatedBy: ['elbow'],
    addresses: [],
    regressionId: 'scapular_pull',
    progressionId: 'band_pullup',
    formCues: [
      'Underhand grip, hands shoulder-width',
      'Lower for a slow 3–5 second count',
      'Keep the elbows tracking close to the body',
    ],
  },

  // ── Assisted ────────────────────────────────────────────────────────────
  {
    id: 'band_pullup',
    name: 'Band-Assisted Pull-Up',
    description:
      'A full pull-up with a resistance band taking some of the load — the most direct path to the first strict rep.',
    category: 'assisted',
    metric: 'reps',
    equipment: ['bar', 'band'],
    contraindicatedBy: [],
    addresses: [],
    regressionId: 'negative_pullup',
    progressionId: 'strict_pullup',
    formCues: [
      'Loop the band on the bar, foot or knee inside it',
      'Full dead hang to chin over the bar',
      'Step down a band level as you get stronger',
    ],
  },
  {
    id: 'foot_assisted_pullup',
    name: 'Foot-Assisted Pull-Up',
    description:
      'A full pull-up with one foot on a chair or box giving just enough help — a band-free way to assist the movement.',
    category: 'assisted',
    metric: 'reps',
    equipment: ['bar'],
    contraindicatedBy: [],
    addresses: [],
    regressionId: 'negative_pullup',
    progressionId: 'strict_pullup',
    formCues: [
      'One foot lightly on a chair or box',
      'Use only as much leg drive as you need',
      'Lead with the back — let the arms follow',
    ],
  },
  {
    id: 'lat_pulldown',
    name: 'Lat Pulldown',
    description:
      'A cable vertical pull at a load lighter than bodyweight — builds pulling strength when a pull-up is not yet possible.',
    category: 'assisted',
    metric: 'reps_loaded',
    equipment: ['lat_machine'],
    contraindicatedBy: [],
    addresses: [],
    progressionId: 'strict_pullup',
    formCues: [
      'Tall chest, slight lean back',
      'Pull the bar to the upper chest',
      'Control the bar back up — no slamming the stack',
    ],
  },

  // ── Rows ────────────────────────────────────────────────────────────────
  {
    id: 'incline_row',
    name: 'Incline Row',
    description:
      'A horizontal row with the body upright on a high bar — the easiest row, building back strength for beginners.',
    category: 'row',
    metric: 'reps',
    equipment: ['bar'],
    contraindicatedBy: [],
    addresses: ['bottom'],
    progressionId: 'australian_row',
    formCues: [
      'Body in a straight line, heels on the floor',
      'Pull the chest to the bar',
      'Squeeze the shoulder blades at the top',
    ],
  },
  {
    id: 'australian_row',
    name: 'Australian Row',
    description:
      'A horizontal inverted row under a low bar — the staple horizontal pull for building the back.',
    category: 'row',
    metric: 'reps',
    equipment: ['bar'],
    contraindicatedBy: [],
    addresses: ['bottom'],
    regressionId: 'incline_row',
    progressionId: 'feet_elevated_row',
    formCues: [
      'Low bar, body straight from heels to head',
      'Pull the chest to the bar, elbows ~45°',
      'Lower under control to full arm extension',
    ],
  },
  {
    id: 'feet_elevated_row',
    name: 'Feet-Elevated Inverted Row',
    description:
      'An inverted row with the feet raised — steeper angle, more bodyweight, the hardest horizontal pull.',
    category: 'row',
    metric: 'reps',
    equipment: ['bar'],
    contraindicatedBy: [],
    addresses: ['bottom'],
    regressionId: 'australian_row',
    formCues: [
      'Feet on a box, body straight and rigid',
      'Pull the chest all the way to the bar',
      'No sagging at the hips',
    ],
  },
  {
    id: 'ring_row',
    name: 'Ring Row',
    description:
      'An inverted row on gymnastic rings — the free-moving handles are easy on the wrists and elbows.',
    category: 'row',
    metric: 'reps',
    equipment: ['rings'],
    contraindicatedBy: [],
    addresses: ['bottom'],
    regressionId: 'incline_row',
    progressionId: 'feet_elevated_row',
    formCues: [
      'Body straight, rings just outside the chest',
      'Let the rings turn naturally as you pull',
      'Drive the elbows down and back',
    ],
  },

  // ── Main pull-up variations ─────────────────────────────────────────────
  {
    id: 'strict_pullup',
    name: 'Strict Pull-Up',
    description:
      'The benchmark movement — dead hang to chin over the bar, no kip, full extension at the bottom.',
    category: 'main',
    metric: 'reps',
    equipment: ['bar'],
    contraindicatedBy: [],
    addresses: [],
    regressionId: 'band_pullup',
    progressionId: 'tempo_pullup',
    formCues: [
      'Start from a full dead hang',
      'Lead with the chest, pull the elbows down',
      'Chin clearly over the bar, then lower fully',
    ],
  },
  {
    id: 'chin_up',
    name: 'Chin-Up',
    description:
      'A pull-up with an underhand grip — more biceps involvement, often a few reps stronger than a pull-up.',
    category: 'main',
    metric: 'reps',
    equipment: ['bar'],
    contraindicatedBy: ['elbow'],
    addresses: ['top'],
    regressionId: 'band_pullup',
    progressionId: 'tempo_pullup',
    formCues: [
      'Underhand grip, hands about shoulder-width',
      'Drive the elbows down toward the ribs',
      'Full dead hang between reps',
    ],
  },
  {
    id: 'neutral_pullup',
    name: 'Neutral-Grip Pull-Up',
    description:
      'A pull-up with palms facing each other — the most joint-friendly grip for the shoulders and elbows.',
    category: 'main',
    metric: 'reps',
    equipment: ['bar'],
    contraindicatedBy: [],
    addresses: [],
    regressionId: 'band_pullup',
    progressionId: 'strict_pullup',
    formCues: [
      'Palms facing each other on parallel handles or rings',
      'Pull the chest toward the hands',
      'Control the descent to a full hang',
    ],
  },
  {
    id: 'tempo_pullup',
    name: 'Tempo Pull-Up',
    description:
      'A strict pull-up performed slowly with a controlled pace — raises difficulty without adding load.',
    category: 'main',
    metric: 'reps',
    equipment: ['bar'],
    contraindicatedBy: [],
    addresses: ['mid'],
    regressionId: 'strict_pullup',
    progressionId: 'weighted_pullup',
    formCues: [
      'Pull for 2–3 seconds, lower for 3 seconds',
      'No bouncing out of the bottom',
      'Hold tension through the whole range',
    ],
  },
  {
    id: 'weighted_pullup',
    name: 'Weighted Pull-Up',
    description:
      'A strict pull-up with added load via a dip belt or vest — the primary driver of maximal pulling strength.',
    category: 'main',
    metric: 'reps_loaded',
    equipment: ['bar', 'added_load'],
    contraindicatedBy: ['shoulder', 'elbow'],
    addresses: [],
    regressionId: 'tempo_pullup',
    progressionId: 'archer_pullup',
    formCues: [
      'Every rep from a full dead hang, chin clearly over',
      'Add load in small jumps — about 1–2.5 kg per week',
      'Strict form first; if form breaks, drop the weight',
    ],
  },
  {
    id: 'archer_pullup',
    name: 'Archer Pull-Up',
    description:
      'A pull-up biased onto one arm while the other stays nearly straight — a step toward the one-arm pull-up.',
    category: 'main',
    metric: 'reps',
    equipment: ['bar'],
    contraindicatedBy: ['shoulder', 'elbow'],
    addresses: ['top'],
    regressionId: 'strict_pullup',
    formCues: [
      'Pull toward one hand, the other arm long',
      'Keep the long arm actively straight',
      'Alternate sides evenly',
    ],
  },
  {
    id: 'l_sit_pullup',
    name: 'L-Sit Pull-Up',
    description:
      'A strict pull-up holding the legs straight out in an L — adds a heavy core demand to the pull.',
    category: 'main',
    metric: 'reps',
    equipment: ['bar'],
    contraindicatedBy: ['lower_back'],
    addresses: [],
    regressionId: 'strict_pullup',
    formCues: [
      'Legs straight and parallel to the floor',
      'Hold the L from the first rep to the last',
      'Avoid swinging — the core stays locked',
    ],
  },

  // ── Isometric holds ─────────────────────────────────────────────────────
  {
    id: 'flexed_hang',
    name: 'Flexed-Arm Hang',
    description:
      'A static hold at the top of the pull-up with the chin over the bar — builds strength in the finish position.',
    category: 'isometric',
    metric: 'hold',
    equipment: ['bar'],
    contraindicatedBy: [],
    addresses: ['top'],
    progressionId: 'top_hold',
    formCues: [
      'Chin over the bar, chest high',
      'Squeeze the whole back to stay up',
      'Lower under control when the hold ends',
    ],
  },
  {
    id: 'top_hold',
    name: 'Top Hold',
    description:
      'A held contraction at the very top of the pull-up — directly trains the chin-over-bar lockout.',
    category: 'isometric',
    metric: 'hold',
    equipment: ['bar'],
    contraindicatedBy: [],
    addresses: ['top'],
    regressionId: 'flexed_hang',
    formCues: [
      'Pull as high as possible, collarbone toward the bar',
      'Keep the shoulder blades pinched down',
      'Stop the set when the chin starts to drop',
    ],
  },
  {
    id: 'mid_hold',
    name: 'Mid-Range Hold',
    description:
      'A static hold with the arms bent near 90° — trains the hardest sticking point of the pull-up.',
    category: 'isometric',
    metric: 'hold',
    equipment: ['bar'],
    contraindicatedBy: [],
    addresses: ['mid'],
    formCues: [
      'Pull to roughly a 90° elbow bend and hold',
      'Keep the elbows from drifting forward',
      'Brace hard — this position is meant to be tough',
    ],
  },

  // ── Grip ────────────────────────────────────────────────────────────────
  {
    id: 'towel_hang',
    name: 'Towel Hang',
    description:
      'A hang gripping towels draped over the bar — a thick, demanding grip when the grip fails before the back.',
    category: 'grip',
    metric: 'hold',
    equipment: ['bar'],
    contraindicatedBy: ['elbow'],
    addresses: [],
    regressionId: 'dead_hang',
    formCues: [
      'One towel per hand, grip near the top',
      'Arms straight, shoulders active',
      'Stop the set before the grip fully gives out',
    ],
  },

  // ── Push (antagonist balance) ───────────────────────────────────────────
  {
    id: 'pushup',
    name: 'Push-Up',
    description:
      'The staple horizontal press — keeps pushing strength balanced with all the pulling volume.',
    category: 'push',
    metric: 'reps',
    equipment: [],
    contraindicatedBy: ['wrist'],
    addresses: [],
    progressionId: 'pike_pushup',
    formCues: [
      'Body in a straight line, ribs down',
      'Lower the chest to a fist off the floor',
      'Elbows about 45° from the body',
    ],
  },
  {
    id: 'pike_pushup',
    name: 'Pike Push-Up',
    description:
      'A push-up in a hips-high pike position — shifts the press overhead for balanced shoulder strength.',
    category: 'push',
    metric: 'reps',
    equipment: [],
    contraindicatedBy: ['wrist', 'shoulder'],
    addresses: [],
    regressionId: 'pushup',
    formCues: [
      'Hips high, body in an inverted V',
      'Lower the crown of the head toward the floor',
      'Press back up to straight arms',
    ],
  },

  // ── Mobility / prep ─────────────────────────────────────────────────────
  {
    id: 'band_pull_apart',
    name: 'Band Pull-Apart',
    description:
      'Pulling a band apart at chest height — wakes up the upper back and keeps the shoulders healthy.',
    category: 'mobility',
    metric: 'reps',
    equipment: ['band'],
    contraindicatedBy: [],
    addresses: [],
    formCues: [
      'Arms straight, band at chest height',
      'Pull apart until the band touches the chest',
      'Squeeze the shoulder blades, return slowly',
    ],
  },
  {
    id: 'shoulder_dislocate',
    name: 'Band Shoulder Dislocate',
    description:
      'Passing a band from in front of the body to behind it — opens up overhead shoulder mobility.',
    category: 'mobility',
    metric: 'reps',
    equipment: ['band'],
    contraindicatedBy: [],
    addresses: [],
    formCues: [
      'Wide grip on the band, arms straight throughout',
      'Pass the band slowly overhead and behind',
      'Widen the grip if it feels pinched',
    ],
  },

  // ── Core ────────────────────────────────────────────────────────────────
  {
    id: 'dead_bug',
    name: 'Dead Bug',
    description:
      'A lying anti-extension core drill — teaches the trunk bracing that keeps a pull-up from swinging.',
    category: 'core',
    metric: 'reps',
    equipment: [],
    contraindicatedBy: [],
    addresses: [],
    progressionId: 'hollow_hold',
    formCues: [
      'Lower back lightly pressed into the floor',
      'Extend the opposite arm and leg slowly',
      'Keep the ribs down — no arching',
    ],
  },
  {
    id: 'hollow_hold',
    name: 'Hollow Body Hold',
    description:
      'A static hollow position on the floor — the braced shape that transfers straight to a tight pull-up.',
    category: 'core',
    metric: 'hold',
    equipment: [],
    contraindicatedBy: ['lower_back'],
    addresses: [],
    regressionId: 'dead_bug',
    progressionId: 'hanging_knee_raise',
    formCues: [
      'Lower back pressed flat, shoulders and legs off the floor',
      'Reach the arms long past the head',
      'Bend the knees to make it easier',
    ],
  },
  {
    id: 'hanging_knee_raise',
    name: 'Hanging Knee Raise',
    description:
      'Raising the knees while hanging from the bar — core strength plus extra grip and bar time.',
    category: 'core',
    metric: 'reps',
    equipment: ['bar'],
    contraindicatedBy: [],
    addresses: [],
    regressionId: 'hollow_hold',
    formCues: [
      'Hang actively, shoulders engaged',
      'Raise the knees toward the chest, no swing',
      'Lower the legs under control',
    ],
  },
];

/** The exercise library keyed by id. */
export const EXERCISES: Readonly<Record<string, Exercise>> = Object.freeze(
  Object.fromEntries(EXERCISE_LIST.map((e): [string, Exercise] => [e.id, e])),
);

/** Every exercise id in the library. */
export type ExerciseId = (typeof EXERCISE_LIST)[number]['id'];

/** All exercises as an array, in catalogue order. */
export const ALL_EXERCISES: readonly Exercise[] = Object.freeze(EXERCISE_LIST);

/**
 * Look up an exercise by id.
 * @throws if the id is not in the library — a programming error, not user input.
 */
export function getExercise(id: string): Exercise {
  const exercise = EXERCISES[id];
  if (!exercise) {
    throw new Error(`Unknown exercise id: "${id}"`);
  }
  return exercise;
}

/**
 * Vertiq — Program Engine: core data model.
 *
 * Phase 0, Step 1. This file defines the vocabulary every other engine module
 * (exercises, audit, tracks, engine, storage) is built from. No behavior here.
 *
 * See `Program-Engine-Spec.md` §5–§6 for the design rationale.
 */

/** An ISO-8601 timestamp string, e.g. "2026-05-23T10:00:00.000Z". */
export type ISOString = string;

// ─── Audit-derived enums ──────────────────────────────────────────────────────
// These mirror the values persisted by app/onboarding.tsx under the audit_* keys.

/** Training track — selected from current max + goal. Spec §4. */
export type TrackId = 'F' | 'V' | 'P' | 'B' | 'M';

/** The user's main goal (audit_goal). */
export type Goal = 'first_pullup' | 'more_reps' | 'add_weight' | 'mastery';

/** Event the user is training for (audit_event) — flavors accessory choices. */
export type EventType =
  | 'military'
  | 'calisthenics'
  | 'climbing'
  | 'sports'
  | 'personal';

/** Target timeline (audit_timeline) — drives program length. */
export type Timeline = '4w' | '8w' | '12w' | '6m' | 'no_deadline';

/** Dead-hang ability (audit_dead_hang) — only collected when current max is 0. */
export type DeadHangBand = 'under_15s' | '15_30s' | '30_60s' | 'over_60s';

/** Where a rep tends to fail (audit_fail_point) — only collected when max >= 1. */
export type FailPoint = 'bottom' | 'mid' | 'top' | 'varies' | 'not_sure';

/** Prior structured strength experience (audit_strength_exp). */
export type StrengthExperience = 'none' | 'some' | 'experienced' | 'advanced';

/** Session-length budget (audit_session_time). */
export type SessionTimeBudget = '15m' | '30m' | '45m' | '60m_plus';

/** Preferred workout structure (audit_workout_structure). */
export type WorkoutStructure = 'pullup_only' | 'integrated' | 'either';

/** How the engine should react to missed sessions (audit_missed_sessions). */
export type MissedSessionPolicy =
  | 'shift_forward'
  | 'keep_schedule'
  | 'ask_me'
  | 'auto_deload';

/** Injuries that filter the exercise pool (audit_injuries). */
export type InjuryTag = 'shoulder' | 'elbow' | 'wrist' | 'lower_back' | 'neck';

// ─── Exercise library types ───────────────────────────────────────────────────

/**
 * Equipment an exercise requires. An empty `equipment` array means the exercise
 * needs nothing but the floor (it works for any user). `bar` covers both a
 * fixed and a doorway pull-up bar; the audit layer maps the user's specific
 * equipment answers onto these needs.
 */
export type EquipmentNeed =
  | 'bar'
  | 'band'
  | 'rings'
  | 'added_load' // dip belt + plates, or a weight vest
  | 'lat_machine';

/** Functional grouping of an exercise — used to slot it into a session. */
export type ExerciseCategory =
  | 'hang' // dead/active hangs — grip + position
  | 'scapular' // scapular pulls/shrugs — the foundation movement
  | 'eccentric' // negatives — lowering-phase overload
  | 'assisted' // band / foot / machine assisted pulls
  | 'row' // horizontal pulling
  | 'main' // the pull-up itself and its variations
  | 'isometric' // static holds at a position
  | 'grip' // dedicated grip work
  | 'push' // antagonist pressing — push/pull balance
  | 'mobility' // shoulder/scapular mobility prep
  | 'core'; // trunk work that transfers to the pull-up

/** How an exercise is measured — determines which prescription fields apply. */
export type ExerciseMetric =
  | 'reps' // counted repetitions
  | 'hold' // a timed static hold (seconds)
  | 'reps_loaded'; // counted repetitions with external load

/** A single entry in the exercise library. See exercises.ts. */
export interface Exercise {
  /** Stable unique id — referenced by sessions, regressions and progressions. */
  id: string;
  /** Human-readable name shown in the app. */
  name: string;
  /** One-line description of the movement. */
  description: string;
  category: ExerciseCategory;
  metric: ExerciseMetric;
  /** Equipment required. `[]` means bodyweight, no equipment. */
  equipment: EquipmentNeed[];
  /** Injuries that make this exercise unsafe — the engine filters these out. */
  contraindicatedBy: InjuryTag[];
  /**
   * Fail points this exercise specifically helps with. Used to pick accessory
   * work for tracks V–B from the user's audit_fail_point answer. Empty = general.
   */
  addresses: FailPoint[];
  /** Easier exercise to drop to when the user is failing the prescription. */
  regressionId?: string;
  /** Harder exercise to advance to once the prescription is mastered. */
  progressionId?: string;
  /** Short coaching cues surfaced during a session. */
  formCues: string[];
}

// ─── Program structure ────────────────────────────────────────────────────────

/** Whether a block is free or behind the Pro paywall. Spec §10. */
export type AccessTier = 'free' | 'pro';

/** The training emphasis of a block (mesocycle). */
export type BlockFocus =
  | 'foundation' // pre-strength work — hangs, scapular, rows (Track F)
  | 'accumulation' // building training volume
  | 'intensification' // raising intensity, trimming volume
  | 'deload' // a planned lighter week
  | 'test' // reassessment — a max AMRAP set
  | 'peak'; // heavy, low-volume peaking (weighted tracks)

/** How an exercise should be performed within one session. */
export interface Prescription {
  sets: number;
  /** Target reps per set. Set for `reps` / `reps_loaded` exercises. */
  reps?: number;
  /** Target hold duration in seconds. Set for `hold` exercises. */
  holdSeconds?: number;
  /** Tempo string, e.g. "31X1" (eccentric-pause-concentric-pause). */
  tempo?: string;
  /** Rest between sets, in seconds. */
  restSeconds: number;
  /** External load in kilograms. Set for `reps_loaded` exercises. */
  loadKg?: number;
  /** Band assistance level, 0 = none. Higher = more assistance. */
  bandLevel?: number;
  /** When true this is an as-many-reps-as-possible / test set. */
  isAmrap?: boolean;
  /** Free-text coaching note specific to this slot. */
  note?: string;
}

/** One exercise placed into a session with its prescription. */
export interface ExerciseSlot {
  exerciseId: string;
  prescription: Prescription;
}

export type SessionKind = 'training' | 'test';
export type SessionStatus = 'upcoming' | 'completed' | 'skipped';

/** What the user actually did when they logged a session. */
export interface SessionResult {
  completedAt: ISOString;
  /** Per main-set performance, parallel to the session's `main` slots/sets. */
  perSet: { reps?: number; holdSeconds?: number; loadKg?: number }[];
  /** Self-reported difficulty — drives adaptive progression. Spec §8. */
  difficulty: 'easy' | 'ok' | 'hard' | 'failed';
  /** Set when the user reported pain — forces a regression. */
  painFlag?: boolean;
  /** For test sessions: the max AMRAP rep count achieved. */
  testMaxReps?: number;
}

/** A single workout day. */
export interface Session {
  id: string;
  /** 1-based position within its week (1..daysPerWeek). */
  dayIndex: number;
  title: string;
  kind: SessionKind;
  estMinutes: number;
  warmup: ExerciseSlot[];
  main: ExerciseSlot[];
  accessory: ExerciseSlot[];
  status: SessionStatus;
  result?: SessionResult;
}

/** One week of training. */
export interface Week {
  /** Global 1-based index across the whole program. */
  index: number;
  blockId: string;
  isDeload: boolean;
  sessions: Session[];
}

/** A mesocycle — a run of weeks with one training emphasis. */
export interface Block {
  id: string;
  name: string;
  /** 1-based position within the program. */
  index: number;
  weekCount: number;
  focus: BlockFocus;
  access: AccessTier;
  weeks: Week[];
}

/**
 * A typed, parsed snapshot of the audit answers, frozen at program-generation
 * time. Lets the engine regenerate later blocks and diff against re-tests
 * without re-reading storage. Standard-path fields the audit never collected
 * are filled with the defaults from Spec §3.
 */
export interface AuditSnapshot {
  path: 'standard' | 'precision';
  // Section 1 — basic profile
  sex: 'male' | 'female' | 'prefer_not';
  age: number;
  heightCm: number;
  bodyweightKg: number;
  nutritionPhase: 'deficit' | 'maintaining' | 'surplus' | 'not_tracking';
  // Section 2 — pull-up baseline
  currentMax: number;
  deadHang?: DeadHangBand;
  lifetimePR: number;
  failPoint?: FailPoint;
  pushupMax: number;
  // Section 3 — goals
  goal: Goal;
  event: EventType;
  timeline: Timeline;
  // Section 4 — equipment & schedule
  equipment: EquipmentNeed[];
  daysPerWeek: number;
  sessionTime: SessionTimeBudget;
  // Section 5 — training context
  strengthExp: StrengthExperience;
  workoutStructure: WorkoutStructure;
  warmsUp: 'always' | 'sometimes' | 'rarely';
  // Section 6 — physical readiness
  overheadReach: 'yes_easy' | 'yes_effort' | 'no';
  gripFails: 'yes' | 'no' | 'not_sure';
  injuries: InjuryTag[];
  // Section 7 — app preferences
  missedSessions: MissedSessionPolicy;
  /** True when a Standard-path default was used for an uncollected field. */
  usedDefaults: boolean;
}

/** A complete generated training program. */
export interface Program {
  id: string;
  createdAt: ISOString;
  trackId: TrackId;
  goal: Goal;
  event: EventType;
  /** Total program length in weeks. */
  timelineWeeks: number;
  daysPerWeek: number;
  /** The audit values this program was generated from. */
  generatedFrom: AuditSnapshot;
  blocks: Block[];
  status: 'active' | 'completed';
  /** Schema version — bumped if the model changes, for storage migration. */
  schemaVersion: 1;
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ONBOARDING_DONE_KEY } from '@/constants/onboarding-storage';

const ACCENT = '#E53E3E';
const SURFACE = '#111111';
const BORDER = '#262626';
const HEADLINE =
  "Pull-ups don't lie. We count them honestly and program from your real numbers.";

type Flow = 'intro' | 'fork' | 'audit' | 'reveal';

// ─── Question index map ───────────────────────────────────────────────────────
// S1 — Basic profile
//  0  Sex
//  1  Age
//  2  Height
//  3  Bodyweight
//  4  Nutrition phase
// S2 — Pull-up baseline
//  5  Max pull-ups now (number input)
//  6  Dead hang [CONDITIONAL: only if max = 0]
//  7  Lifetime PR (number input)
//  8  Fail point  [CONDITIONAL: only if max ≥ 1]
//  9  Push-up max (number input)
// S3 — Goals
// 10  Main goal
// 11  Specific event / test
// 12  Target timeline          ← Standard ends here
// S4 — Equipment & schedule
// 13  Equipment (multi-select)
// 14  Days per week
// 15  Minutes per session
// 16  Training time of day
// 17  Weekly pattern
// S5 — Training context
// 18  Other training (multi-select)
// 19  Previous strength experience
// 20  Workout structure preference
// 21  Programs tried (multi-select)
// 22  Warm up?
// S6 — Physical readiness
// 23  Overhead reach
// 24  Grip fails first?
// 25  Overtraining / burnout?
// 26  Current injuries (multi-select)
// S7 — App & preferences
// 27  Handle missed sessions
// 28  Film sets for AI?
// 29  Reminders                ← Precision ends here

const STANDARD_TOTAL = 13; // indices 0-12, always 1 skipped → 12 shown
const PRECISION_TOTAL = 30; // indices 0-29, always 1 skipped → 29 shown

const AUDIT_KEYS = {
  path: 'audit_path',
  sex: 'audit_sex',
  age: 'audit_age',
  height: 'audit_height',
  heightUnit: 'audit_height_unit',
  bodyweight: 'audit_bodyweight',
  bodyweightUnit: 'audit_bodyweight_unit',
  nutritionPhase: 'audit_nutrition_phase',
  currentMax: 'audit_current_max',
  deadHang: 'audit_dead_hang',
  lifetimePR: 'audit_lifetime_pr',
  failPoint: 'audit_fail_point',
  pushupMax: 'audit_pushup_max',
  goal: 'audit_goal',
  event: 'audit_event',
  timeline: 'audit_timeline',
  equipment: 'audit_equipment',
  days: 'audit_days',
  sessionTime: 'audit_session_time',
  trainingTime: 'audit_training_time',
  weeklyPattern: 'audit_weekly_pattern',
  otherTraining: 'audit_other_training',
  strengthExp: 'audit_strength_exp',
  workoutStructure: 'audit_workout_structure',
  previousPrograms: 'audit_previous_programs',
  warmsUp: 'audit_warms_up',
  overheadReach: 'audit_overhead_reach',
  gripFails: 'audit_grip_fails',
  overtraining: 'audit_overtraining',
  injuries: 'audit_injuries',
  missedSessions: 'audit_missed_sessions',
  filmSets: 'audit_film_sets',
  reminders: 'audit_reminders',
} as const;

const SCREEN_W = Dimensions.get('window').width;

function percentileLine(reps: number): string {
  const r = Math.max(0, Math.floor(reps));
  if (r === 0) return 'Bottom 50% of adult humans';
  if (r <= 4) return 'Top 30% of adult humans';
  if (r <= 9) return 'Top 15% of adult humans';
  if (r <= 14) return 'Top 8% of adult humans';
  if (r <= 19) return 'Top 3% of adult humans';
  return 'Top 1% of adult humans';
}

function archetypeFor(reps: number): { title: string; tagline: string } {
  const r = Math.max(0, Math.floor(reps));
  if (r === 0) return { title: 'Zero', tagline: 'Building your first strict pull-up' };
  if (r <= 4) return { title: 'Sub-5', tagline: 'From your first reps to 8 strict pull-ups' };
  if (r <= 9) return { title: 'Building', tagline: 'Reaching 12–15 reps through periodized volume' };
  if (r <= 14) return { title: 'Plateau', tagline: 'Breaking through the 15-rep wall' };
  if (r <= 19) return { title: 'Elite', tagline: 'Pushing past 20 reps into weighted territory' };
  return { title: 'Mastery', tagline: 'Sustained mastery with weighted progression' };
}

// ─── helpers for multi-select toggles ────────────────────────────────────────
function toggleItem(prev: string[], slug: string, noneKey = 'none'): string[] {
  if (slug === noneKey) return [noneKey];
  const withoutNone = prev.filter((x) => x !== noneKey);
  const has = withoutNone.includes(slug);
  const next = has ? withoutNone.filter((x) => x !== slug) : [...withoutNone, slug];
  return next.length === 0 ? [noneKey] : next;
}

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const [flow, setFlow] = useState<Flow>('intro');
  const [reps, setReps] = useState<number | null>(null);

  const [auditIndex, setAuditIndex] = useState(0);
  const auditNavDir = useRef(1);
  const slideX = useRef(new Animated.Value(0)).current;
  const slideOpacity = useRef(new Animated.Value(1)).current;

  const [auditPath, setAuditPath] = useState<'standard' | 'precision'>('standard');
  const auditTotal = auditPath === 'precision' ? PRECISION_TOTAL : STANDARD_TOTAL;

  // ── Section 1 state ──────────────────────────────────────────────────────
  const [auditAge, setAuditAge] = useState(25);
  const [auditHeight, setAuditHeight] = useState('170');
  const [auditHeightUnit, setAuditHeightUnit] = useState<'cm' | 'in'>('cm');
  const [auditBodyweight, setAuditBodyweight] = useState('70');
  const [auditUnit, setAuditUnit] = useState<'kg' | 'lbs'>('kg');
  const [auditNutritionPhase, setAuditNutritionPhase] = useState<string | null>(null);

  // ── Section 2 state ──────────────────────────────────────────────────────
  const [auditCurrentMax, setAuditCurrentMax] = useState('');
  const [auditDeadHang, setAuditDeadHang] = useState<string | null>(null);
  const [auditLifetimePR, setAuditLifetimePR] = useState('');
  const [auditFailPoint, setAuditFailPoint] = useState<string | null>(null);
  const [auditPushupMax, setAuditPushupMax] = useState('');

  // ── Section 3 state ──────────────────────────────────────────────────────
  const [auditGoal, setAuditGoal] = useState<string | null>(null);
  const [auditEvent, setAuditEvent] = useState<string | null>(null);
  const [auditTimeline, setAuditTimeline] = useState<string | null>(null);

  // ── Section 4 state ──────────────────────────────────────────────────────
  const [auditEquipment, setAuditEquipment] = useState<string[]>([]);
  const [auditDays, setAuditDays] = useState(3);
  const [auditSessionTime, setAuditSessionTime] = useState<string | null>(null);
  const [auditTrainingTime, setAuditTrainingTime] = useState<string | null>(null);
  const [auditWeeklyPattern, setAuditWeeklyPattern] = useState<string | null>(null);

  // ── Section 5 state ──────────────────────────────────────────────────────
  const [auditOtherTraining, setAuditOtherTraining] = useState<string[]>([]);
  const [auditStrengthExp, setAuditStrengthExp] = useState<string | null>(null);
  const [auditWorkoutStructure, setAuditWorkoutStructure] = useState<string | null>(null);
  const [auditPreviousPrograms, setAuditPreviousPrograms] = useState<string[]>([]);
  const [auditWarmsUp, setAuditWarmsUp] = useState<string | null>(null);

  // ── Section 6 state ──────────────────────────────────────────────────────
  const [auditOverheadReach, setAuditOverheadReach] = useState<string | null>(null);
  const [auditGripFails, setAuditGripFails] = useState<string | null>(null);
  const [auditOvertraining, setAuditOvertraining] = useState<string | null>(null);
  const [auditInjuries, setAuditInjuries] = useState<string[]>([]);

  // ── Section 7 state ──────────────────────────────────────────────────────
  const [auditMissedSessions, setAuditMissedSessions] = useState<string | null>(null);
  const [auditFilmSets, setAuditFilmSets] = useState<string | null>(null);
  const [auditReminders, setAuditReminders] = useState<string | null>(null);

  // ── Reveal animation ─────────────────────────────────────────────────────
  const revealTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const repOpacity = useRef(new Animated.Value(0)).current;
  const pctOpacity = useRef(new Animated.Value(0)).current;
  const archOpacity = useRef(new Animated.Value(0)).current;
  const ctaOpacity = useRef(new Animated.Value(0)).current;
  const [revealStage, setRevealStage] = useState(0);

  const persist = useCallback(async (key: string, value: string) => {
    await AsyncStorage.setItem(key, value);
  }, []);

  useEffect(() => {
    return () => { revealTimersRef.current.forEach(clearTimeout); };
  }, []);

  const fadeIn = useCallback((v: Animated.Value) => {
    Animated.timing(v, { toValue: 1, duration: 420, useNativeDriver: true }).start();
  }, []);

  useEffect(() => {
    if (flow !== 'reveal' || reps == null) return;
    repOpacity.setValue(0); pctOpacity.setValue(0);
    archOpacity.setValue(0); ctaOpacity.setValue(0);
    setRevealStage(0);
    revealTimersRef.current.forEach(clearTimeout);
    revealTimersRef.current = [];
    const t0 = setTimeout(() => setRevealStage(1), 0);
    const t1 = setTimeout(() => setRevealStage(2), 1000);
    const t2 = setTimeout(() => setRevealStage(3), 2000);
    const t3 = setTimeout(() => setRevealStage(4), 3000);
    revealTimersRef.current.push(t0, t1, t2, t3);
    return () => { revealTimersRef.current.forEach(clearTimeout); revealTimersRef.current = []; };
  }, [flow, reps, repOpacity, pctOpacity, archOpacity, ctaOpacity]);

  useEffect(() => {
    if (revealStage === 1) fadeIn(repOpacity);
    if (revealStage === 2) fadeIn(pctOpacity);
    if (revealStage === 3) fadeIn(archOpacity);
    if (revealStage === 4) fadeIn(ctaOpacity);
  }, [revealStage, fadeIn, repOpacity, pctOpacity, archOpacity, ctaOpacity]);

  // ── Conditional skip logic ────────────────────────────────────────────────
  // Q6 (dead hang) only shown when max = 0
  // Q8 (fail point) only shown when max ≥ 1
  const shouldSkip = useCallback((index: number): boolean => {
    const n = parseInt(auditCurrentMax, 10);
    const hasReps = !isNaN(n) && n >= 1;
    if (index === 6) return hasReps;
    if (index === 8) return !hasReps;
    return false;
  }, [auditCurrentMax]);

  const getNextIndex = useCallback((from: number, dir: number): number => {
    let next = from + dir;
    const limit = auditTotal - 1;
    while (next >= 0 && next <= limit && shouldSkip(next)) next += dir;
    return Math.max(0, Math.min(next, limit));
  }, [auditTotal, shouldSkip]);

  // ── Navigation ────────────────────────────────────────────────────────────
  const navigateAudit = useCallback((newIndex: number, dir: number) => {
    auditNavDir.current = dir;
    Animated.parallel([
      Animated.timing(slideX, {
        toValue: -dir * SCREEN_W * 0.22, duration: 150,
        easing: Easing.in(Easing.ease), useNativeDriver: true,
      }),
      Animated.timing(slideOpacity, {
        toValue: 0, duration: 130, useNativeDriver: true,
      }),
    ]).start(() => {
      setAuditIndex(newIndex);
      slideX.setValue(dir * SCREEN_W * 0.45);
      slideOpacity.setValue(0);
      Animated.parallel([
        Animated.spring(slideX, { toValue: 0, tension: 68, friction: 12, useNativeDriver: true }),
        Animated.timing(slideOpacity, {
          toValue: 1, duration: 210, easing: Easing.out(Easing.ease), useNativeDriver: true,
        }),
      ]).start();
    });
  }, [slideOpacity, slideX]);

  const goAuditNext = useCallback(() => {
    navigateAudit(getNextIndex(auditIndex, 1), 1);
  }, [auditIndex, getNextIndex, navigateAudit]);

  const goAuditPrev = useCallback(() => {
    navigateAudit(getNextIndex(auditIndex, -1), -1);
  }, [auditIndex, getNextIndex, navigateAudit]);

  const onIntroContinue = useCallback(() => setFlow('fork'), []);

  const onPickPath = useCallback(async (path: 'standard' | 'precision') => {
    await persist(AUDIT_KEYS.path, path);
    setAuditPath(path);
    auditNavDir.current = 1;
    setAuditIndex(0);
    slideX.setValue(SCREEN_W * 0.45);
    slideOpacity.setValue(0);
    setFlow('audit');
    Animated.parallel([
      Animated.spring(slideX, { toValue: 0, tension: 68, friction: 12, useNativeDriver: true }),
      Animated.timing(slideOpacity, {
        toValue: 1, duration: 210, easing: Easing.out(Easing.ease), useNativeDriver: true,
      }),
    ]).start();
  }, [persist, slideOpacity, slideX]);

  const onAuditBack = useCallback(() => {
    if (auditIndex > 0) { goAuditPrev(); return; }
    setFlow('fork');
  }, [auditIndex, goAuditPrev]);

  const finishAudit = useCallback(() => {
    const n = parseInt(auditCurrentMax.replace(/\s/g, ''), 10);
    setReps(isNaN(n) || n < 0 ? 0 : Math.min(n, 999));
    setFlow('reveal');
  }, [auditCurrentMax]);

  const onStartFree = useCallback(async () => {
    await AsyncStorage.setItem(ONBOARDING_DONE_KEY, 'true');
    router.replace('/(tabs)');
  }, []);

  // ── Section 1 handlers ────────────────────────────────────────────────────
  const onSelectSex = useCallback(async (v: string) => {
    await persist(AUDIT_KEYS.sex, v); goAuditNext();
  }, [goAuditNext, persist]);

  const onAgePersistAndNext = useCallback(async () => {
    const clamped = Math.min(99, Math.max(16, auditAge));
    setAuditAge(clamped);
    await persist(AUDIT_KEYS.age, String(clamped));
    goAuditNext();
  }, [auditAge, goAuditNext, persist]);

  const onHeightNext = useCallback(async () => {
    const n = parseFloat(auditHeight.replace(',', '.'));
    if (isNaN(n) || n <= 0) return;
    await persist(AUDIT_KEYS.height, String(n));
    await persist(AUDIT_KEYS.heightUnit, auditHeightUnit);
    goAuditNext();
  }, [auditHeight, auditHeightUnit, goAuditNext, persist]);

  const onBodyweightNext = useCallback(async () => {
    const n = parseFloat(auditBodyweight.replace(',', '.'));
    if (isNaN(n) || n <= 0) return;
    await persist(AUDIT_KEYS.bodyweight, String(n));
    await persist(AUDIT_KEYS.bodyweightUnit, auditUnit);
    goAuditNext();
  }, [auditBodyweight, auditUnit, goAuditNext, persist]);

  const onSelectNutritionPhase = useCallback(async (v: string) => {
    setAuditNutritionPhase(v);
    await persist(AUDIT_KEYS.nutritionPhase, v); goAuditNext();
  }, [goAuditNext, persist]);

  // ── Section 2 handlers ────────────────────────────────────────────────────
  const onCurrentMaxNext = useCallback(async () => {
    const n = parseInt(auditCurrentMax.replace(/\s/g, ''), 10);
    if (isNaN(n) || n < 0) return;
    await persist(AUDIT_KEYS.currentMax, String(n));
    goAuditNext();
  }, [auditCurrentMax, goAuditNext, persist]);

  const onSelectDeadHang = useCallback(async (v: string) => {
    setAuditDeadHang(v);
    await persist(AUDIT_KEYS.deadHang, v); goAuditNext();
  }, [goAuditNext, persist]);

  const onLifetimePRNext = useCallback(async () => {
    const n = parseInt(auditLifetimePR.replace(/\s/g, ''), 10);
    if (isNaN(n) || n < 0) return;
    await persist(AUDIT_KEYS.lifetimePR, String(n));
    goAuditNext();
  }, [auditLifetimePR, goAuditNext, persist]);

  const onSelectFailPoint = useCallback(async (v: string) => {
    setAuditFailPoint(v);
    await persist(AUDIT_KEYS.failPoint, v); goAuditNext();
  }, [goAuditNext, persist]);

  const onPushupMaxNext = useCallback(async () => {
    const n = parseInt(auditPushupMax.replace(/\s/g, ''), 10);
    if (isNaN(n) || n < 0) return;
    await persist(AUDIT_KEYS.pushupMax, String(n));
    goAuditNext();
  }, [auditPushupMax, goAuditNext, persist]);

  // ── Section 3 handlers ────────────────────────────────────────────────────
  const onSelectGoal = useCallback(async (v: string) => {
    setAuditGoal(v);
    await persist(AUDIT_KEYS.goal, v); goAuditNext();
  }, [goAuditNext, persist]);

  const onSelectEvent = useCallback(async (v: string) => {
    setAuditEvent(v);
    await persist(AUDIT_KEYS.event, v); goAuditNext();
  }, [goAuditNext, persist]);

  const onSelectTimeline = useCallback(async (v: string) => {
    setAuditTimeline(v);
    await persist(AUDIT_KEYS.timeline, v);
    if (auditPath === 'precision') { goAuditNext(); } else { finishAudit(); }
  }, [auditPath, finishAudit, goAuditNext, persist]);

  // ── Section 4 handlers ────────────────────────────────────────────────────
  const toggleEquipment = useCallback((slug: string) => {
    setAuditEquipment((prev) => {
      const next = toggleItem(prev, slug, 'none');
      void persist(AUDIT_KEYS.equipment, JSON.stringify(next));
      return next;
    });
  }, [persist]);

  const onEquipmentNext = useCallback(async () => {
    await persist(AUDIT_KEYS.equipment, JSON.stringify(auditEquipment.length ? auditEquipment : ['none']));
    goAuditNext();
  }, [auditEquipment, goAuditNext, persist]);

  const onSelectDays = useCallback(async (d: number) => {
    setAuditDays(d); await persist(AUDIT_KEYS.days, String(d));
  }, [persist]);

  const onDaysNext = useCallback(async () => {
    await persist(AUDIT_KEYS.days, String(auditDays)); goAuditNext();
  }, [auditDays, goAuditNext, persist]);

  const onSelectSessionTime = useCallback(async (v: string) => {
    setAuditSessionTime(v); await persist(AUDIT_KEYS.sessionTime, v); goAuditNext();
  }, [goAuditNext, persist]);

  const onSelectTrainingTime = useCallback(async (v: string) => {
    setAuditTrainingTime(v); await persist(AUDIT_KEYS.trainingTime, v); goAuditNext();
  }, [goAuditNext, persist]);

  const onSelectWeeklyPattern = useCallback(async (v: string) => {
    setAuditWeeklyPattern(v); await persist(AUDIT_KEYS.weeklyPattern, v); goAuditNext();
  }, [goAuditNext, persist]);

  // ── Section 5 handlers ────────────────────────────────────────────────────
  const toggleOtherTraining = useCallback((slug: string) => {
    setAuditOtherTraining((prev) => {
      const next = toggleItem(prev, slug, 'nothing');
      void persist(AUDIT_KEYS.otherTraining, JSON.stringify(next));
      return next;
    });
  }, [persist]);

  const onOtherTrainingNext = useCallback(async () => {
    await persist(AUDIT_KEYS.otherTraining, JSON.stringify(auditOtherTraining.length ? auditOtherTraining : ['nothing']));
    goAuditNext();
  }, [auditOtherTraining, goAuditNext, persist]);

  const onSelectStrengthExp = useCallback(async (v: string) => {
    setAuditStrengthExp(v); await persist(AUDIT_KEYS.strengthExp, v); goAuditNext();
  }, [goAuditNext, persist]);

  const onSelectWorkoutStructure = useCallback(async (v: string) => {
    setAuditWorkoutStructure(v); await persist(AUDIT_KEYS.workoutStructure, v); goAuditNext();
  }, [goAuditNext, persist]);

  const togglePreviousPrograms = useCallback((slug: string) => {
    setAuditPreviousPrograms((prev) => {
      const next = toggleItem(prev, slug, 'none');
      void persist(AUDIT_KEYS.previousPrograms, JSON.stringify(next));
      return next;
    });
  }, [persist]);

  const onPreviousProgramsNext = useCallback(async () => {
    await persist(AUDIT_KEYS.previousPrograms, JSON.stringify(auditPreviousPrograms.length ? auditPreviousPrograms : ['none']));
    goAuditNext();
  }, [auditPreviousPrograms, goAuditNext, persist]);

  const onSelectWarmsUp = useCallback(async (v: string) => {
    setAuditWarmsUp(v); await persist(AUDIT_KEYS.warmsUp, v); goAuditNext();
  }, [goAuditNext, persist]);

  // ── Section 6 handlers ────────────────────────────────────────────────────
  const onSelectOverheadReach = useCallback(async (v: string) => {
    setAuditOverheadReach(v); await persist(AUDIT_KEYS.overheadReach, v); goAuditNext();
  }, [goAuditNext, persist]);

  const onSelectGripFails = useCallback(async (v: string) => {
    setAuditGripFails(v); await persist(AUDIT_KEYS.gripFails, v); goAuditNext();
  }, [goAuditNext, persist]);

  const onSelectOvertraining = useCallback(async (v: string) => {
    setAuditOvertraining(v); await persist(AUDIT_KEYS.overtraining, v); goAuditNext();
  }, [goAuditNext, persist]);

  const toggleInjury = useCallback((slug: string) => {
    setAuditInjuries((prev) => {
      const next = toggleItem(prev, slug, 'none');
      void persist(AUDIT_KEYS.injuries, JSON.stringify(next));
      return next;
    });
  }, [persist]);

  const onInjuriesNext = useCallback(async () => {
    await persist(AUDIT_KEYS.injuries, JSON.stringify(auditInjuries.length ? auditInjuries : ['none']));
    goAuditNext();
  }, [auditInjuries, goAuditNext, persist]);

  // ── Section 7 handlers ────────────────────────────────────────────────────
  const onSelectMissedSessions = useCallback(async (v: string) => {
    setAuditMissedSessions(v); await persist(AUDIT_KEYS.missedSessions, v); goAuditNext();
  }, [goAuditNext, persist]);

  const onSelectFilmSets = useCallback(async (v: string) => {
    setAuditFilmSets(v); await persist(AUDIT_KEYS.filmSets, v); goAuditNext();
  }, [goAuditNext, persist]);

  const onSelectReminders = useCallback(async (v: string) => {
    setAuditReminders(v); await persist(AUDIT_KEYS.reminders, v); finishAudit();
  }, [finishAudit, persist]);

  // ── Progress ──────────────────────────────────────────────────────────────
  // Exactly 1 question is always conditionally skipped (Q6 or Q8)
  const visibleTotal = auditTotal - 1;
  const skipsBeforeCurrent =
    (shouldSkip(6) && auditIndex > 6 ? 1 : 0) +
    (shouldSkip(8) && auditIndex > 8 ? 1 : 0);
  const visibleIndex = auditIndex - skipsBeforeCurrent;
  const auditProgress = (visibleIndex + 1) / visibleTotal;

  const arche = reps != null ? archetypeFor(reps) : null;
  const pct = reps != null ? percentileLine(reps) : '';

  // ── Render questions ──────────────────────────────────────────────────────
  const choice = (
    label: string,
    value: string,
    selected: boolean,
    onPress: () => void,
  ) => (
    <Pressable
      key={value}
      style={[styles.choiceBtn, selected && styles.choiceBtnSelected]}
      onPress={onPress}>
      <Text style={[styles.choiceBtnText, selected && styles.choiceBtnTextSelected]}>
        {label}
      </Text>
    </Pressable>
  );

  const renderAuditQuestion = () => {
    switch (auditIndex) {

      // ── S1: Basic profile ──────────────────────────────────────────────
      case 0:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Basic profile</Text>
            <Text style={styles.auditQ}>What is your sex?</Text>
            {choice('Male', 'male', false, () => void onSelectSex('male'))}
            {choice('Female', 'female', false, () => void onSelectSex('female'))}
            {choice('Prefer not to say', 'prefer_not', false, () => void onSelectSex('prefer_not'))}
          </View>
        );

      case 1:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Basic profile</Text>
            <Text style={styles.auditQ}>How old are you?</Text>
            <View style={styles.stepperRow}>
              <Pressable style={styles.stepperSide} onPress={() => setAuditAge((a) => Math.max(16, a - 1))} hitSlop={8}>
                <Text style={styles.stepperGlyph}>−</Text>
              </Pressable>
              <Text style={styles.stepperValue}>{auditAge}</Text>
              <Pressable style={styles.stepperSide} onPress={() => setAuditAge((a) => Math.min(99, a + 1))} hitSlop={8}>
                <Text style={styles.stepperGlyph}>+</Text>
              </Pressable>
            </View>
            <Pressable style={styles.accentCta} onPress={() => void onAgePersistAndNext()}>
              <Text style={styles.accentCtaText}>Next</Text>
            </Pressable>
          </View>
        );

      case 2:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Basic profile</Text>
            <Text style={styles.auditQ}>What is your height?</Text>
            <View style={styles.unitRow}>
              <Pressable onPress={() => setAuditHeightUnit('cm')} style={[styles.unitChip, auditHeightUnit === 'cm' && styles.unitChipOn]}>
                <Text style={[styles.unitChipText, auditHeightUnit === 'cm' && styles.unitChipTextOn]}>cm</Text>
              </Pressable>
              <Pressable onPress={() => setAuditHeightUnit('in')} style={[styles.unitChip, auditHeightUnit === 'in' && styles.unitChipOn]}>
                <Text style={[styles.unitChipText, auditHeightUnit === 'in' && styles.unitChipTextOn]}>in</Text>
              </Pressable>
            </View>
            <TextInput
              value={auditHeight}
              onChangeText={setAuditHeight}
              keyboardType="decimal-pad"
              style={styles.bodyweightInput}
              placeholder="0"
              placeholderTextColor="#555"
              onSubmitEditing={() => void onHeightNext()}
            />
            <Pressable style={styles.accentCta} onPress={() => void onHeightNext()}>
              <Text style={styles.accentCtaText}>Next</Text>
            </Pressable>
          </View>
        );

      case 3:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Basic profile</Text>
            <Text style={styles.auditQ}>What is your bodyweight?</Text>
            <View style={styles.unitRow}>
              <Pressable onPress={() => setAuditUnit('kg')} style={[styles.unitChip, auditUnit === 'kg' && styles.unitChipOn]}>
                <Text style={[styles.unitChipText, auditUnit === 'kg' && styles.unitChipTextOn]}>kg</Text>
              </Pressable>
              <Pressable onPress={() => setAuditUnit('lbs')} style={[styles.unitChip, auditUnit === 'lbs' && styles.unitChipOn]}>
                <Text style={[styles.unitChipText, auditUnit === 'lbs' && styles.unitChipTextOn]}>lbs</Text>
              </Pressable>
            </View>
            <TextInput
              value={auditBodyweight}
              onChangeText={setAuditBodyweight}
              keyboardType="decimal-pad"
              style={styles.bodyweightInput}
              placeholder="0"
              placeholderTextColor="#555"
              onSubmitEditing={() => void onBodyweightNext()}
            />
            <Pressable style={styles.accentCta} onPress={() => void onBodyweightNext()}>
              <Text style={styles.accentCtaText}>Next</Text>
            </Pressable>
          </View>
        );

      case 4:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Basic profile</Text>
            <Text style={styles.auditQ}>Current nutrition phase?</Text>
            {[
              { v: 'deficit', label: 'Calorie deficit' },
              { v: 'maintaining', label: 'Maintaining' },
              { v: 'surplus', label: 'Calorie surplus' },
              { v: 'not_tracking', label: 'Not tracking' },
            ].map(({ v, label }) => choice(label, v, auditNutritionPhase === v, () => void onSelectNutritionPhase(v)))}
          </View>
        );

      // ── S2: Pull-up baseline ───────────────────────────────────────────
      case 5:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Pull-up baseline</Text>
            <Text style={styles.auditQ}>Max strict pull-ups right now?</Text>
            <Text style={styles.auditHint}>
              Strict = dead hang start · chin clears the bar · full arm extension at bottom · no kipping or swinging
            </Text>
            <TextInput
              value={auditCurrentMax}
              onChangeText={setAuditCurrentMax}
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor="#555"
              style={styles.bodyweightInput}
              maxLength={3}
              returnKeyType="done"
              onSubmitEditing={() => void onCurrentMaxNext()}
            />
            <Pressable style={styles.accentCta} onPress={() => void onCurrentMaxNext()}>
              <Text style={styles.accentCtaText}>Next</Text>
            </Pressable>
          </View>
        );

      case 6: // CONDITIONAL — only shown if max = 0
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Pull-up baseline</Text>
            <Text style={styles.auditQ}>How long can you dead hang?</Text>
            {[
              { v: 'under_15s', label: 'Under 15 seconds' },
              { v: '15_30s', label: '15 – 30 seconds' },
              { v: '30_60s', label: '30 – 60 seconds' },
              { v: 'over_60s', label: 'Over 60 seconds' },
            ].map(({ v, label }) => choice(label, v, auditDeadHang === v, () => void onSelectDeadHang(v)))}
          </View>
        );

      case 7:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Pull-up baseline</Text>
            <Text style={styles.auditQ}>Lifetime PR — strict pull-ups?</Text>
            <Text style={styles.auditHint}>Most strict pull-ups you've ever done in a single set, ever.</Text>
            <TextInput
              value={auditLifetimePR}
              onChangeText={setAuditLifetimePR}
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor="#555"
              style={styles.bodyweightInput}
              maxLength={3}
              returnKeyType="done"
              onSubmitEditing={() => void onLifetimePRNext()}
            />
            <Pressable style={styles.accentCta} onPress={() => void onLifetimePRNext()}>
              <Text style={styles.accentCtaText}>Next</Text>
            </Pressable>
          </View>
        );

      case 8: // CONDITIONAL — only shown if max ≥ 1
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Pull-up baseline</Text>
            <Text style={styles.auditQ}>Where does your pull-up usually fail?</Text>
            {[
              { v: 'bottom', label: 'Just off the dead hang (bottom)' },
              { v: 'mid', label: 'Halfway up (mid-pull)' },
              { v: 'top', label: 'Near the top (chin to bar)' },
              { v: 'varies', label: 'Varies' },
              { v: 'not_sure', label: 'Not sure' },
            ].map(({ v, label }) => choice(label, v, auditFailPoint === v, () => void onSelectFailPoint(v)))}
          </View>
        );

      case 9:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Pull-up baseline</Text>
            <Text style={styles.auditQ}>Max push-ups in one strict set?</Text>
            <Text style={styles.auditHint}>Chest to floor, full lockout. Gives us your push/pull balance.</Text>
            <TextInput
              value={auditPushupMax}
              onChangeText={setAuditPushupMax}
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor="#555"
              style={styles.bodyweightInput}
              maxLength={3}
              returnKeyType="done"
              onSubmitEditing={() => void onPushupMaxNext()}
            />
            <Pressable style={styles.accentCta} onPress={() => void onPushupMaxNext()}>
              <Text style={styles.accentCtaText}>Next</Text>
            </Pressable>
          </View>
        );

      // ── S3: Goals ──────────────────────────────────────────────────────
      case 10:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Goals</Text>
            <Text style={styles.auditQ}>What is your main goal?</Text>
            {[
              { v: 'first_pullup', label: 'Build my first strict pull-up' },
              { v: 'more_reps', label: 'Reach more reps' },
              { v: 'add_weight', label: 'Add weight' },
              { v: 'mastery', label: 'Sustained mastery' },
            ].map(({ v, label }) => choice(label, v, auditGoal === v, () => void onSelectGoal(v)))}
          </View>
        );

      case 11:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Goals</Text>
            <Text style={styles.auditQ}>Training for a specific event or test?</Text>
            {[
              { v: 'military', label: 'Military or tactical test' },
              { v: 'calisthenics', label: 'Calisthenics competition' },
              { v: 'climbing', label: 'Climbing season' },
              { v: 'sports', label: 'Sports tryout or season' },
              { v: 'personal', label: 'Just personal progress' },
            ].map(({ v, label }) => choice(label, v, auditEvent === v, () => void onSelectEvent(v)))}
          </View>
        );

      case 12:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Goals</Text>
            <Text style={styles.auditQ}>By when do you want to hit your goal?</Text>
            {[
              { v: '4w', label: '4 weeks' },
              { v: '8w', label: '8 weeks' },
              { v: '12w', label: '12 weeks' },
              { v: '6m', label: '6 months' },
              { v: 'no_deadline', label: 'No specific deadline' },
            ].map(({ v, label }) => choice(label, v, auditTimeline === v, () => void onSelectTimeline(v)))}
          </View>
        );

      // ── S4: Equipment & schedule ───────────────────────────────────────
      case 13:
        return (
          <ScrollView style={styles.auditCard} showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionLabel}>Equipment & schedule</Text>
            <Text style={styles.auditQ}>What equipment do you have?</Text>
            <Text style={styles.auditHint}>Select all that apply.</Text>
            {[
              { v: 'fixed_bar', label: 'Fixed pull-up bar' },
              { v: 'doorway_bar', label: 'Doorway bar' },
              { v: 'dip_belt', label: 'Dip belt + weight plates' },
              { v: 'weight_vest', label: 'Weight vest' },
              { v: 'bands', label: 'Resistance bands' },
              { v: 'rings', label: 'Gymnastic rings' },
              { v: 'lat_pulldown', label: 'Lat pulldown machine' },
              { v: 'none', label: 'No equipment yet' },
            ].map(({ v, label }) => choice(label, v, auditEquipment.includes(v), () => toggleEquipment(v)))}
            <Pressable style={[styles.accentCta, { marginBottom: 16 }]} onPress={() => void onEquipmentNext()}>
              <Text style={styles.accentCtaText}>Next</Text>
            </Pressable>
          </ScrollView>
        );

      case 14:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Equipment & schedule</Text>
            <Text style={styles.auditQ}>Days per week you can train?</Text>
            <View style={styles.daysRow}>
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <Pressable key={d} onPress={() => void onSelectDays(d)}
                  style={[styles.dayDot, auditDays === d && styles.dayDotOn]}>
                  <Text style={[styles.dayDotText, auditDays === d && styles.dayDotTextOn]}>{d}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable style={styles.accentCta} onPress={() => void onDaysNext()}>
              <Text style={styles.accentCtaText}>Next</Text>
            </Pressable>
          </View>
        );

      case 15:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Equipment & schedule</Text>
            <Text style={styles.auditQ}>Minutes available per session?</Text>
            {[
              { v: '15m', label: 'Up to 15 minutes' },
              { v: '30m', label: 'Around 30 minutes' },
              { v: '45m', label: 'Around 45 minutes' },
              { v: '60m_plus', label: '60+ minutes' },
            ].map(({ v, label }) => choice(label, v, auditSessionTime === v, () => void onSelectSessionTime(v)))}
          </View>
        );

      case 16:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Equipment & schedule</Text>
            <Text style={styles.auditQ}>Preferred training time of day?</Text>
            {[
              { v: 'early_morning', label: 'Early morning' },
              { v: 'mid_day', label: 'Mid-day' },
              { v: 'evening', label: 'Evening' },
              { v: 'variable', label: 'Variable' },
            ].map(({ v, label }) => choice(label, v, auditTrainingTime === v, () => void onSelectTrainingTime(v)))}
          </View>
        );

      case 17:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Equipment & schedule</Text>
            <Text style={styles.auditQ}>What's your typical weekly pattern?</Text>
            {[
              { v: 'consistent', label: 'Same days and times each week' },
              { v: 'flexible', label: 'Busy but flexible' },
              { v: 'unpredictable', label: 'Unpredictable schedule' },
              { v: 'shift_work', label: 'Shift work or frequent travel' },
            ].map(({ v, label }) => choice(label, v, auditWeeklyPattern === v, () => void onSelectWeeklyPattern(v)))}
          </View>
        );

      // ── S5: Training context ───────────────────────────────────────────
      case 18:
        return (
          <ScrollView style={styles.auditCard} showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionLabel}>Training context</Text>
            <Text style={styles.auditQ}>Other training you do regularly?</Text>
            <Text style={styles.auditHint}>Select all that apply.</Text>
            {[
              { v: 'lifting', label: 'Lifting' },
              { v: 'cardio', label: 'Running or cardio' },
              { v: 'sports', label: 'Sports' },
              { v: 'martial_arts', label: 'Martial arts' },
              { v: 'climbing', label: 'Climbing' },
              { v: 'yoga', label: 'Yoga or mobility' },
              { v: 'nothing', label: 'Nothing else' },
            ].map(({ v, label }) => choice(label, v, auditOtherTraining.includes(v), () => toggleOtherTraining(v)))}
            <Pressable style={[styles.accentCta, { marginBottom: 16 }]} onPress={() => void onOtherTrainingNext()}>
              <Text style={styles.accentCtaText}>Next</Text>
            </Pressable>
          </ScrollView>
        );

      case 19:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Training context</Text>
            <Text style={styles.auditQ}>Previous structured strength training experience?</Text>
            {[
              { v: 'none', label: 'None' },
              { v: 'some', label: 'Some (less than 1 year)' },
              { v: 'experienced', label: 'Experienced (1–3 years)' },
              { v: 'advanced', label: 'Advanced (3+ years)' },
            ].map(({ v, label }) => choice(label, v, auditStrengthExp === v, () => void onSelectStrengthExp(v)))}
          </View>
        );

      case 20:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Training context</Text>
            <Text style={styles.auditQ}>Workout structure preference?</Text>
            {[
              { v: 'pullup_only', label: 'Pull-up focused sessions only' },
              { v: 'integrated', label: 'Pull-ups integrated into upper-body workouts' },
              { v: 'either', label: 'Either — let Vertiq decide' },
            ].map(({ v, label }) => choice(label, v, auditWorkoutStructure === v, () => void onSelectWorkoutStructure(v)))}
          </View>
        );

      case 21:
        return (
          <ScrollView style={styles.auditCard} showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionLabel}>Training context</Text>
            <Text style={styles.auditQ}>Programs you've previously tried?</Text>
            <Text style={styles.auditHint}>Select all that apply.</Text>
            {[
              { v: 'armstrong', label: 'Armstrong' },
              { v: 'recon_ron', label: 'Recon Ron' },
              { v: 'grease_groove', label: 'Grease the Groove' },
              { v: 'russian_fighter', label: 'Russian Fighter' },
              { v: 'convict', label: 'Convict Conditioning' },
              { v: 'five_three_one', label: '5/3/1 weighted' },
              { v: 'tactical_barbell', label: 'Tactical Barbell' },
              { v: 'bwf', label: 'r/BWF Recommended Routine' },
              { v: 'other', label: 'Other' },
              { v: 'none', label: 'None' },
            ].map(({ v, label }) => choice(label, v, auditPreviousPrograms.includes(v), () => togglePreviousPrograms(v)))}
            <Pressable style={[styles.accentCta, { marginBottom: 16 }]} onPress={() => void onPreviousProgramsNext()}>
              <Text style={styles.accentCtaText}>Next</Text>
            </Pressable>
          </ScrollView>
        );

      case 22:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Training context</Text>
            <Text style={styles.auditQ}>Do you typically warm up before training?</Text>
            {[
              { v: 'always', label: 'Always' },
              { v: 'sometimes', label: 'Sometimes' },
              { v: 'rarely', label: 'Rarely or never' },
            ].map(({ v, label }) => choice(label, v, auditWarmsUp === v, () => void onSelectWarmsUp(v)))}
          </View>
        );

      // ── S6: Physical readiness ─────────────────────────────────────────
      case 23:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Physical readiness</Text>
            <Text style={styles.auditQ}>
              Can you reach full overhead with arms straight and palms forward, without arching your back?
            </Text>
            {[
              { v: 'yes_easy', label: 'Yes, easily' },
              { v: 'yes_effort', label: 'Yes, with effort' },
              { v: 'no', label: 'No' },
            ].map(({ v, label }) => choice(label, v, auditOverheadReach === v, () => void onSelectOverheadReach(v)))}
          </View>
        );

      case 24:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Physical readiness</Text>
            <Text style={styles.auditQ}>Does your grip usually fail before your back and arms?</Text>
            {[
              { v: 'yes', label: 'Yes' },
              { v: 'no', label: 'No' },
              { v: 'not_sure', label: 'Not sure' },
            ].map(({ v, label }) => choice(label, v, auditGripFails === v, () => void onSelectGripFails(v)))}
          </View>
        );

      case 25:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Physical readiness</Text>
            <Text style={styles.auditQ}>Have you ever experienced overtraining or burnout?</Text>
            {[
              { v: 'yes', label: 'Yes' },
              { v: 'no', label: 'No' },
            ].map(({ v, label }) => choice(label, v, auditOvertraining === v, () => void onSelectOvertraining(v)))}
          </View>
        );

      case 26:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>Physical readiness</Text>
            <Text style={styles.auditQ}>Any current injuries?</Text>
            <Text style={styles.auditHint}>Select all that apply.</Text>
            {[
              { v: 'shoulder', label: 'Shoulder' },
              { v: 'elbow', label: 'Elbow' },
              { v: 'wrist', label: 'Wrist' },
              { v: 'lower_back', label: 'Lower back' },
              { v: 'neck', label: 'Neck' },
              { v: 'other', label: 'Other' },
              { v: 'none', label: 'None' },
            ].map(({ v, label }) => choice(label, v, auditInjuries.includes(v), () => toggleInjury(v)))}
            <Pressable style={[styles.accentCta, { marginTop: 16 }]} onPress={() => void onInjuriesNext()}>
              <Text style={styles.accentCtaText}>Next</Text>
            </Pressable>
          </View>
        );

      // ── S7: App & preferences ──────────────────────────────────────────
      case 27:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>App preferences</Text>
            <Text style={styles.auditQ}>How should Vertiq handle missed sessions?</Text>
            {[
              { v: 'shift_forward', label: 'Shift the calendar forward' },
              { v: 'keep_schedule', label: 'Keep moving on schedule' },
              { v: 'ask_me', label: 'Ask me each time' },
              { v: 'auto_deload', label: 'Auto-deload after 3+ days off' },
            ].map(({ v, label }) => choice(label, v, auditMissedSessions === v, () => void onSelectMissedSessions(v)))}
          </View>
        );

      case 28:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>App preferences</Text>
            <Text style={styles.auditQ}>Will you film your sets for AI form analysis?</Text>
            {[
              { v: 'every_session', label: 'Yes, every session' },
              { v: 'sometimes', label: 'Sometimes' },
              { v: 'not_at_first', label: 'Not at first' },
            ].map(({ v, label }) => choice(label, v, auditFilmSets === v, () => void onSelectFilmSets(v)))}
          </View>
        );

      case 29:
        return (
          <View style={styles.auditCard}>
            <Text style={styles.sectionLabel}>App preferences</Text>
            <Text style={styles.auditQ}>How do you want to be reminded?</Text>
            {[
              { v: 'daily', label: 'Daily reminders' },
              { v: 'weekly', label: 'Weekly check-ins only' },
              { v: 'none', label: 'No notifications' },
              { v: 'auto', label: 'Let Vertiq decide' },
            ].map(({ v, label }) => choice(label, v, auditReminders === v, () => void onSelectReminders(v)))}
          </View>
        );

      default:
        return null;
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {/* ── Intro ─────────────────────────────────────────────────────── */}
      {flow === 'intro' ? (
        <View style={[styles.column, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]}>
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Text style={styles.headline}>{HEADLINE}</Text>
          </View>
          <Pressable style={styles.primaryBtn} onPress={onIntroContinue}>
            <Text style={styles.primaryBtnText}>Continue</Text>
          </Pressable>
        </View>
      ) : null}

      {/* ── Fork ──────────────────────────────────────────────────────── */}
      {flow === 'fork' ? (
        <ScrollView
          contentContainerStyle={[styles.column, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled">
          <Text style={styles.forkTitle}>How do you want to build your plan?</Text>
          <Text style={styles.forkHint}>Both paths give you a real program. Pick what fits your time.</Text>

          <Pressable style={styles.pathCard} onPress={() => void onPickPath('standard')}>
            <View style={styles.pathCardRow}>
              <Text style={styles.pathCardTitle}>Standard</Text>
              <Text style={styles.pathCardBadge}>12 Q</Text>
            </View>
            <Text style={styles.pathCardSub}>A solid plan in about 2 minutes</Text>
          </Pressable>

          <Pressable style={[styles.pathCard, styles.pathCardAccent]} onPress={() => void onPickPath('precision')}>
            <View style={styles.pathCardRow}>
              <Text style={styles.pathCardTitle}>Precision</Text>
              <Text style={[styles.pathCardBadge, styles.pathCardBadgeAccent]}>29 Q</Text>
            </View>
            <Text style={styles.pathCardSub}>
              Full personalization — recovery, nutrition, grip, schedule and more
            </Text>
          </Pressable>
        </ScrollView>
      ) : null}

      {/* ── Audit ─────────────────────────────────────────────────────── */}
      {flow === 'audit' ? (
        <View style={[styles.column, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.auditHeaderRow}>
            <Pressable onPress={onAuditBack} hitSlop={12} style={styles.backBtn}>
              <Text style={styles.backBtnText}>Back</Text>
            </Pressable>
            <Text style={styles.progressLabel}>
              {visibleIndex + 1} / {visibleTotal}
            </Text>
            <View style={styles.headerSpacer} />
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${auditProgress * 100}%` }]} />
          </View>

          <KeyboardAvoidingView
            style={styles.auditBody}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={insets.top + 40}>
            <Animated.View style={[styles.auditSlide, { transform: [{ translateX: slideX }], opacity: slideOpacity }]}>
              {renderAuditQuestion()}
            </Animated.View>
          </KeyboardAvoidingView>
        </View>
      ) : null}

      {/* ── Reveal ────────────────────────────────────────────────────── */}
      {flow === 'reveal' && reps != null && arche ? (
        <View style={[styles.column, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.revealStack}>
            {revealStage >= 1 ? (
              <Animated.View style={{ opacity: repOpacity }}>
                <Text style={styles.repHuge}>{reps}</Text>
              </Animated.View>
            ) : null}
            {revealStage >= 2 ? (
              <Animated.View style={[styles.revealGap, { opacity: pctOpacity }]}>
                <Text style={styles.percentText}>{pct}</Text>
              </Animated.View>
            ) : null}
            {revealStage >= 3 ? (
              <Animated.View style={[styles.revealGap, { opacity: archOpacity }]}>
                <Text style={styles.archTitle}>{arche.title}</Text>
                <Text style={styles.archTag}>{arche.tagline}</Text>
              </Animated.View>
            ) : null}
          </View>
          <View style={styles.ctaSlot}>
            {revealStage >= 4 ? (
              <Animated.View style={{ opacity: ctaOpacity, alignSelf: 'stretch' }}>
                <Pressable style={styles.primaryBtn} onPress={() => void onStartFree()}>
                  <Text style={styles.primaryBtnText}>Start free</Text>
                </Pressable>
              </Animated.View>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0A0A0A' },
  column: { flexGrow: 1, paddingHorizontal: 24 },
  headline: {
    color: '#E8E8E8', fontSize: 27, lineHeight: 38,
    fontWeight: '300', textAlign: 'center', letterSpacing: 0.3,
  },

  // ── Intro ────────────────────────────────────────────────────────────────
  primaryBtn: {
    backgroundColor: ACCENT, paddingVertical: 17,
    borderRadius: 14, alignItems: 'center',
  },
  primaryBtnText: {
    color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 0.4,
  },

  // ── Fork ─────────────────────────────────────────────────────────────────
  forkTitle: {
    color: '#fff', fontSize: 24, fontWeight: '700',
    textAlign: 'center', marginBottom: 8, letterSpacing: 0.2,
  },
  forkHint: {
    color: '#666', fontSize: 14, lineHeight: 21,
    textAlign: 'center', marginBottom: 32,
  },
  pathCard: {
    borderWidth: 1, borderColor: BORDER, backgroundColor: SURFACE,
    borderRadius: 18, padding: 22, marginBottom: 14,
  },
  pathCardAccent: { borderColor: 'rgba(229,62,62,0.35)' },
  pathCardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pathCardTitle: {
    color: '#fff', fontSize: 18, fontWeight: '700', letterSpacing: 0.1,
  },
  pathCardSub: { color: '#555', fontSize: 13, lineHeight: 20, marginTop: 4 },
  pathCardBadge: { color: '#444', fontSize: 12, fontWeight: '600', letterSpacing: 0.5 },
  pathCardBadgeAccent: { color: ACCENT },

  // ── Audit header ─────────────────────────────────────────────────────────
  auditHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  backBtn: { minWidth: 72, paddingVertical: 6 },
  backBtnText: { color: ACCENT, fontSize: 15, fontWeight: '600' },
  progressLabel: {
    flex: 1, color: '#444', fontSize: 12,
    textAlign: 'center', fontWeight: '500', letterSpacing: 0.5,
  },
  headerSpacer: { minWidth: 72 },
  progressTrack: {
    height: 2, backgroundColor: '#1E1E1E', borderRadius: 1,
    overflow: 'hidden', marginBottom: 24,
  },
  progressFill: { height: '100%', backgroundColor: ACCENT, borderRadius: 1 },

  // ── Audit card ───────────────────────────────────────────────────────────
  auditBody: { flex: 1, overflow: 'hidden' },
  auditSlide: { flex: 1, width: SCREEN_W - 48, alignSelf: 'center' },
  auditCard: { flex: 1, paddingTop: 4 },
  sectionLabel: {
    color: ACCENT, fontSize: 11, fontWeight: '700',
    letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 10,
  },
  auditQ: {
    color: '#F0F0F0', fontSize: 22, lineHeight: 31,
    fontWeight: '700', marginBottom: 8, letterSpacing: 0.1,
  },
  auditHint: { color: '#555', fontSize: 13, lineHeight: 19, marginBottom: 22 },

  // ── Choice buttons ───────────────────────────────────────────────────────
  choiceBtn: {
    borderWidth: 1, borderColor: BORDER, backgroundColor: SURFACE,
    paddingVertical: 16, paddingHorizontal: 18, borderRadius: 13,
    marginBottom: 10, alignItems: 'flex-start', minHeight: 52, justifyContent: 'center',
  },
  choiceBtnSelected: { borderColor: ACCENT, backgroundColor: 'rgba(229,62,62,0.08)' },
  choiceBtnText: { color: '#888', fontSize: 15, fontWeight: '500' },
  choiceBtnTextSelected: { color: '#fff', fontWeight: '600' },

  // ── CTA ──────────────────────────────────────────────────────────────────
  accentCta: {
    marginTop: 24, alignSelf: 'stretch', backgroundColor: ACCENT,
    paddingVertical: 17, borderRadius: 14, alignItems: 'center',
  },
  accentCtaText: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },

  // ── Stepper ──────────────────────────────────────────────────────────────
  stepperRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', marginBottom: 28, gap: 28,
  },
  stepperSide: {
    width: 48, height: 48, borderRadius: 24, borderWidth: 1,
    borderColor: BORDER, backgroundColor: SURFACE, alignItems: 'center', justifyContent: 'center',
  },
  stepperGlyph: { color: '#ccc', fontSize: 24, fontWeight: '300', lineHeight: 28 },
  stepperValue: {
    color: '#fff', fontSize: 52, fontWeight: '200',
    minWidth: 88, textAlign: 'center', fontVariant: ['tabular-nums'],
  },

  // ── Unit chips ───────────────────────────────────────────────────────────
  unitRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 18 },
  unitChip: {
    borderWidth: 1, borderColor: BORDER, backgroundColor: SURFACE,
    paddingVertical: 10, paddingHorizontal: 24, borderRadius: 999,
  },
  unitChipOn: { borderColor: ACCENT, backgroundColor: 'rgba(229,62,62,0.08)' },
  unitChipText: { color: '#666', fontSize: 15, fontWeight: '600' },
  unitChipTextOn: { color: '#fff' },

  // ── Number input ─────────────────────────────────────────────────────────
  bodyweightInput: {
    borderBottomWidth: 1, borderBottomColor: BORDER,
    fontSize: 48, color: '#fff', textAlign: 'center',
    paddingVertical: 10, marginBottom: 24,
    fontVariant: ['tabular-nums'], fontWeight: '200',
  },

  // ── Days row ─────────────────────────────────────────────────────────────
  daysRow: {
    flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'center', gap: 10, marginBottom: 24,
  },
  dayDot: {
    width: 44, height: 44, borderRadius: 22, borderWidth: 1,
    borderColor: BORDER, backgroundColor: SURFACE, alignItems: 'center', justifyContent: 'center',
  },
  dayDotOn: { borderColor: ACCENT, backgroundColor: 'rgba(229,62,62,0.1)' },
  dayDotText: { color: '#666', fontSize: 15, fontWeight: '600' },
  dayDotTextOn: { color: '#fff', fontWeight: '700' },

  // ── Reveal ───────────────────────────────────────────────────────────────
  revealStack: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  revealGap: { marginTop: 24, alignItems: 'center' },
  repHuge: {
    color: ACCENT, fontSize: 96, fontWeight: '200', fontVariant: ['tabular-nums'],
  },
  percentText: {
    color: '#888', fontSize: 18, lineHeight: 26, fontWeight: '500', textAlign: 'center',
  },
  archTitle: {
    color: '#fff', fontSize: 28, fontWeight: '700',
    textAlign: 'center', marginBottom: 8, letterSpacing: 0.2,
  },
  archTag: { color: '#666', fontSize: 15, lineHeight: 23, textAlign: 'center', paddingHorizontal: 8 },
  ctaSlot: { alignSelf: 'stretch', minHeight: 56, justifyContent: 'flex-end' },
});

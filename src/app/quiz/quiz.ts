import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  InjectionToken,
  Injector,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { isPublicAnimal } from '../shared/animal-status';
import { displayLabel } from '../shared/display-labels';
import { PhotoSource, photoSource } from '../shared/photo-source';
import { ImageLightbox, type ImageLightboxImage } from '../shared/image-lightbox/image-lightbox';
import { NoPhotoPlaceholder } from '../shared/no-photo-placeholder/no-photo-placeholder';
import {
  formatQuizDate,
  QUIZ_CARD_FILE,
  QUIZ_SHARE_STATUS_MS,
  QuizShareCard,
  quizShareUrl,
  shareQuizCard,
} from './quiz-share';
import { QUIZ_FACT_LIST, QuizFact } from './quiz-facts';
import { viennaDateKey } from '../shared/vienna-date';
import {
  createDataRoundBuilder,
  dataQuestionKey,
  dataQuestionText,
  dataReveal as buildDataReveal,
  DataQuestion,
  DataQuestionType,
} from './quiz-data-questions';

export const QUIZ_CHOICES = 4;

export const QUIZ_ROUND_LENGTH = 10;

export function quizScoreTitle(score: number): string {
  if (score >= 10) return 'Perfect! You know your animals';
  if (score >= 8) return 'Amazing!';
  if (score >= 6) return 'Well done!';
  if (score >= 4) return 'Not bad!';
  return 'Keep exploring!';
}

export const QUIZ_BEST_STORAGE = 'animaldb.quiz.bestStreak';

export const QUIZ_MISSED_STORAGE = 'animaldb.quiz.missed';

export const QUIZ_DAILY_STORAGE = 'animaldb.quiz.dailyBest';

export const QUIZ_DAILY_ROUNDS = 10;

export const QUIZ_DAILY_TZ = 'Europe/Vienna';

export const QUIZ_RANDOM = new InjectionToken<() => number>('QUIZ_RANDOM', {
  providedIn: 'root',
  factory: () => Math.random,
});

export const QUIZ_FACTS = new InjectionToken<readonly QuizFact[]>('QUIZ_FACTS', {
  providedIn: 'root',
  factory: () => QUIZ_FACT_LIST,
});

export type QuizRoundKind = 'fact' | 'photo' | 'data';

export interface QuizRound {
  kind: QuizRoundKind;
  fact: QuizFact | null;
  data: DataQuestion | null;
  answer: Animal;
  choices: Animal[];
}

export interface QuizFilter {
  taxonomicClass: string;
  habitatType: string;
}

export interface DailyBest {
  date: string;
  score: number;
  streak: number;
  total: number;
}

export function matchesFilter(animal: Animal, filter: QuizFilter): boolean {
  const habitat = categoryKey(filter.habitatType);
  return (
    (!filter.taxonomicClass || animal.taxonomicClass === filter.taxonomicClass) &&
    (!habitat || (animal.habitatTypes ?? []).some((type) => categoryKey(type) === habitat))
  );
}

export function readBestStreak(): number {
  try {
    const stored = Number(localStorage.getItem(QUIZ_BEST_STORAGE));
    return Number.isSafeInteger(stored) && stored > 0 ? stored : 0;
  } catch {
    return 0;
  }
}

function saveBestStreak(best: number): void {
  try {
    localStorage.setItem(QUIZ_BEST_STORAGE, String(best));
  } catch {}
}

export function readMissedIds(): number[] {
  try {
    const raw = localStorage.getItem(QUIZ_MISSED_STORAGE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [
      ...new Set(
        parsed.filter(
          (id): id is number => typeof id === 'number' && Number.isSafeInteger(id) && id > 0,
        ),
      ),
    ];
  } catch {
    return [];
  }
}

function saveMissedIds(ids: number[]): void {
  try {
    if (ids.length === 0) localStorage.removeItem(QUIZ_MISSED_STORAGE);
    else localStorage.setItem(QUIZ_MISSED_STORAGE, JSON.stringify(ids));
  } catch {}
}

export function quizDateKey(now: Date = new Date()): string {
  return viennaDateKey(now);
}

export function seedFromDate(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function readDailyBest(today: string = quizDateKey()): DailyBest | null {
  try {
    const raw = localStorage.getItem(QUIZ_DAILY_STORAGE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DailyBest>;
    if (!parsed || parsed.date !== today) return null;
    const score = Number(parsed.score);
    const streak = Number(parsed.streak);
    const total = Number(parsed.total);
    if (!Number.isSafeInteger(score) || score < 0) return null;
    if (!Number.isSafeInteger(streak) || streak < 0) return null;
    if (total !== QUIZ_DAILY_ROUNDS) return null;
    return { date: today, score, streak, total };
  } catch {
    return null;
  }
}

function saveDailyBest(best: DailyBest): void {
  try {
    localStorage.setItem(QUIZ_DAILY_STORAGE, JSON.stringify(best));
  } catch {}
}

function isBetterDaily(candidate: DailyBest, current: DailyBest | null): boolean {
  if (!current || current.date !== candidate.date) return true;
  if (candidate.score !== current.score) return candidate.score > current.score;
  return candidate.streak > current.streak;
}

function distinctValues(values: (string | null)[]): string[] {
  return [...new Set(values.filter((value): value is string => !!value?.trim()))];
}

function nameKey(animal: Animal): string {
  return animal.commonName.trim().toLowerCase();
}

export function hasPhoto(animal: Animal): boolean {
  return !!animal.thumbnailUrl?.trim();
}

function normName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function scientificMatch(factName: string, animalName: string): boolean {
  const fact = normName(factName);
  const animal = normName(animalName);
  if (!fact || !animal) return false;
  if (fact === animal) return true;
  if (!fact.includes(' ')) return animal.split(' ')[0] === fact;
  return false;
}

export function matchFactAnimal(fact: QuizFact, animals: readonly Animal[]): Animal | null {
  const byScience = animals.find(
    (animal) =>
      !!animal.scientificName && scientificMatch(fact.scientificName, animal.scientificName),
  );
  if (byScience) return byScience;
  const common = normName(fact.commonName);
  return animals.find((animal) => normName(animal.commonName) === common) ?? null;
}

function linkedFacts(
  facts: readonly QuizFact[],
  animals: readonly Animal[],
): { fact: QuizFact; answer: Animal }[] {
  const linked: { fact: QuizFact; answer: Animal }[] = [];
  for (const fact of facts) {
    const answer = matchFactAnimal(fact, animals);
    if (answer) linked.push({ fact, answer });
  }
  return linked;
}

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.min(items.length - 1, Math.floor(random() * items.length))];
}

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function categoryKey(value: string | null | undefined): string | null {
  return value?.trim().toLowerCase() || null;
}

export function sharesHabitatType(
  first: Pick<Animal, 'habitatTypes'>,
  second: Pick<Animal, 'habitatTypes'>,
): boolean {
  const secondTypes = new Set(
    (second.habitatTypes ?? []).map(categoryKey).filter((type): type is string => type !== null),
  );
  return (first.habitatTypes ?? []).some((type) => {
    const key = categoryKey(type);
    return key !== null && secondTypes.has(key);
  });
}

export function pickChoices(
  answer: Animal,
  pool: readonly Animal[],
  random: () => number = Math.random,
): Animal[] | null {
  if (!answer.commonName?.trim()) return null;
  const answerKey = nameKey(answer);

  const candidates = pool.filter(
    (animal) => animal.commonName?.trim() && nameKey(animal) !== answerKey,
  );
  const answerClass = categoryKey(answer.taxonomicClass);
  const answerHasHabitats = (answer.habitatTypes ?? []).some((habitat) => !!categoryKey(habitat));
  const buckets = answerClass
    ? [
        answerHasHabitats
          ? candidates.filter(
              (animal) =>
                categoryKey(animal.taxonomicClass) === answerClass &&
                sharesHabitatType(answer, animal),
            )
          : [],
        candidates.filter(
          (animal) =>
            categoryKey(animal.taxonomicClass) === answerClass &&
            (!answerHasHabitats || !sharesHabitatType(answer, animal)),
        ),
        candidates.filter((animal) => categoryKey(animal.taxonomicClass) !== answerClass),
      ]
    : [candidates];
  const choices = new Map<string, Animal>([[answerKey, answer]]);

  for (const bucket of buckets) {
    if (choices.size === QUIZ_CHOICES) break;
    for (const animal of shuffle(bucket, random)) {
      if (choices.size === QUIZ_CHOICES) break;
      const key = nameKey(animal);
      if (!choices.has(key)) choices.set(key, animal);
    }
  }

  return choices.size === QUIZ_CHOICES ? shuffle([...choices.values()], random) : null;
}

export function buildFactRound(
  facts: readonly QuizFact[],
  animals: readonly Animal[],
  random: () => number = Math.random,
  avoid: ReadonlySet<number> = new Set(),
): QuizRound | null {
  const named = animals.filter((animal) => animal.commonName?.trim());
  if (new Set(named.map(nameKey)).size < QUIZ_CHOICES) return null;
  const linked = linkedFacts(facts, named);
  const fresh = linked.filter((item) => !avoid.has(item.answer.id));
  const pool = fresh.length > 0 ? fresh : linked;
  if (pool.length === 0) return null;
  const picked = pick(pool, random);
  const choices = pickChoices(picked.answer, named, random);
  if (!choices) return null;
  return {
    kind: 'fact',
    fact: picked.fact,
    data: null,
    answer: picked.answer,
    choices,
  };
}

function photoRoundForAnswer(
  facts: readonly QuizFact[],
  answer: Animal,
  animals: readonly Animal[],
  random: () => number,
): QuizRound | null {
  const named = animals.filter((animal) => animal.commonName?.trim());
  const choices = pickChoices(answer, named, random);
  if (!choices) return null;
  const fact = linkedFacts(facts, named).find((item) => item.answer.id === answer.id)?.fact ?? null;
  return { kind: 'photo', fact, data: null, answer, choices };
}

export function buildPhotoRound(
  facts: readonly QuizFact[],
  animals: readonly Animal[],
  random: () => number = Math.random,
  avoid: ReadonlySet<number> = new Set(),
): QuizRound | null {
  const named = animals.filter((animal) => animal.commonName?.trim());
  const candidates = named.filter(hasPhoto);
  if (candidates.length === 0) return null;
  const fresh = candidates.filter((animal) => !avoid.has(animal.id));
  const answer = pick(fresh.length > 0 ? fresh : candidates, random);
  return photoRoundForAnswer(facts, answer, named, random);
}

export function buildRoundPlan(
  facts: readonly QuizFact[],
  animals: readonly Animal[],
  random: () => number,
  count: number,
  avoid: ReadonlySet<number> = new Set(),
): QuizRound[] {
  const named = animals.filter((animal) => animal.commonName?.trim());
  if (new Set(named.map(nameKey)).size < QUIZ_CHOICES) return [];
  const plan: QuizRound[] = [];
  const used = new Set<number>();
  const usedDataQuestions = new Set<string>();
  let previousDataType: DataQuestionType | undefined;
  const buildDataRound = count > 2 ? createDataRoundBuilder(named) : undefined;
  const factsWithAnswers = linkedFacts(facts, named);
  const candidates = (kind: QuizRoundKind) =>
    kind === 'fact' ? factsWithAnswers.map((item) => item.answer) : named.filter(hasPhoto);
  for (let slot = 0; slot < count && plan.length < count; slot++) {
    if (slot % 3 === 2) {
      const dataRound = buildDataRound?.(random, new Set([...avoid, ...used]), previousDataType, {
        usedAnswerIds: used,
        usedQuestions: usedDataQuestions,
      });
      if (dataRound) {
        plan.push(dataRound);
        used.add(dataRound.answer.id);
        if (dataRound.data) {
          previousDataType = dataRound.data.type;
          usedDataQuestions.add(dataQuestionKey(dataRound.data));
        }
        continue;
      }
    }
    const wanted: QuizRoundKind = slot % 2 === 0 ? 'fact' : 'photo';
    const build = (kind: QuizRoundKind) => {
      const available = candidates(kind).filter((animal) => !used.has(animal.id));
      if (available.length === 0) return null;
      const excluded = available.some((animal) => !avoid.has(animal.id))
        ? new Set([...avoid, ...used])
        : used;
      return kind === 'fact'
        ? buildFactRound(facts, named, random, excluded)
        : buildPhotoRound(facts, named, random, excluded);
    };
    let round = build(wanted);
    if (!round) {
      round = build(wanted === 'fact' ? 'photo' : 'fact');
    }
    if (!round) continue;
    plan.push(round);
    used.add(round.answer.id);
  }
  return plan;
}

export function buildDailyPlan(
  facts: readonly QuizFact[],
  animals: readonly Animal[],
  dateKey: string,
): QuizRound[] | null {
  const stable = [...animals].sort((a, b) => a.id - b.id);
  const plan = buildRoundPlan(facts, stable, mulberry32(seedFromDate(dateKey)), QUIZ_DAILY_ROUNDS);
  return plan.length === QUIZ_DAILY_ROUNDS ? plan : null;
}

@Component({
  selector: 'app-quiz',
  imports: [RouterLink, ImageLightbox, NoPhotoPlaceholder],
  templateUrl: './quiz.html',
  styleUrls: ['./quiz.css', './quiz-question.css', './quiz-answers.css'],
  host: {
    '(document:keydown)': 'onKey($event)',
    '(document:click)': 'onOptionsDocumentClick($event)',
  },
})
export class Quiz {
  protected readonly displayLabel = displayLabel;
  private animalService = inject(AnimalService);
  private random = inject(QUIZ_RANDOM);
  private injector = inject(Injector);
  private cardFile = inject(QUIZ_CARD_FILE);
  private facts = inject(QUIZ_FACTS);

  private request?: Subscription;
  private animals = signal<Animal[]>([]);
  private brokenPhotos = new Set<number>();
  private fallbackPhotos = signal<Set<number>>(new Set());
  private nextButton = viewChild<ElementRef<HTMLButtonElement>>('nextButton');
  private choiceButtons = viewChildren<ElementRef<HTMLButtonElement>>('choiceButton');
  private resultCard = viewChild<ElementRef<HTMLElement>>('resultCard');
  private optionsRoot = viewChild<ElementRef<HTMLElement>>('optionsRoot');
  private optionsButton = viewChild<ElementRef<HTMLButtonElement>>('optionsButton');
  private quizLightbox = viewChild<ImageLightbox>('quizLightbox');
  private shareTimers = new Map<'daily' | 'best', ReturnType<typeof setTimeout>>();
  private streakPopTimer?: ReturnType<typeof setTimeout>;
  private shareLock: 'daily' | 'best' | null = null;

  round = signal<QuizRound | null>(null);
  plan = signal<QuizRound[] | null>(null);
  index = signal(0);
  finished = signal(false);
  picked = signal<number | null>(null);
  loading = signal(true);
  error = signal(false);
  score = signal(0);
  played = signal(0);
  streak = signal(0);
  streakPop = signal(false);
  best = signal(readBestStreak());
  missedIds = signal<number[]>(readMissedIds());
  roundMissedIds = signal<number[]>([]);
  practiceMode = signal(false);
  dailyMode = signal(false);
  dailyBest = signal<DailyBest | null>(readDailyBest());
  runBestStreak = signal(0);
  solutionShown = signal(false);
  lightboxImage = signal<ImageLightboxImage | null>(null);
  classFilter = signal('');
  habitatFilter = signal('');
  dailyShareStatus = signal<'copied' | 'error' | null>(null);
  bestShareStatus = signal<'copied' | 'error' | null>(null);
  optionsOpen = signal(false);

  missedCount = computed(() => this.missedIds().length);
  filterActive = computed(() => !!this.classFilter() || !!this.habitatFilter());
  poolRestricted = computed(
    () => !this.dailyMode() && (this.practiceMode() || this.filterActive()),
  );
  classes = computed(() =>
    this.sortedLabels(
      'class',
      this.animals().map((a) => a.taxonomicClass),
    ),
  );
  habitats = computed(() =>
    this.sortedLabels(
      'habitat',
      this.animals()
        .flatMap((animal) => animal.habitatTypes ?? [])
        .map(categoryKey),
    ),
  );
  questionNumber = computed(() => this.index() + 1);
  progressTotal = computed(() => this.plan()?.length ?? 0);
  progressDots = computed(() => {
    const plan = this.plan() ?? [];
    const missed = new Set(this.roundMissedIds());
    const index = this.index();
    const answered = this.answered();
    return plan.map((round, dotIndex) => {
      let state: 'correct' | 'wrong' | 'current' | 'upcoming';
      if (dotIndex < index || (dotIndex === index && answered)) {
        state = missed.has(round.answer.id) ? 'wrong' : 'correct';
      } else {
        state = dotIndex === index ? 'current' : 'upcoming';
      }
      return { index: dotIndex, state };
    });
  });
  scoreTitle = computed(() => quizScoreTitle(this.score()));
  summaryMisses = computed(() => {
    const missed = new Set(this.roundMissedIds());
    return (this.plan() ?? [])
      .slice(0, this.index() + 1)
      .filter((round) => missed.has(round.answer.id))
      .map((round) => round.answer);
  });
  showFilters = computed(
    () =>
      !this.dailyMode() &&
      (this.classes().length > 0 || this.habitats().length > 0 || this.missedCount() > 0),
  );
  optionsExpanded = computed(() => this.optionsOpen());

  answered = computed(() => this.picked() !== null || this.solutionShown());
  correct = computed(() => this.picked() !== null && this.picked() === this.round()?.answer.id);
  roundLast = computed(() => this.index() >= (this.plan()?.length ?? 0) - 1);
  progressText = computed(() => `Question ${this.questionNumber()} of ${this.progressTotal()}`);
  dailyShareMessage = computed(() => this.shareMessage(this.dailyShareStatus()));
  bestShareMessage = computed(() => this.shareMessage(this.bestShareStatus()));

  constructor() {
    this.load();
    inject(DestroyRef).onDestroy(() => {
      this.request?.unsubscribe();
      for (const timer of this.shareTimers.values()) clearTimeout(timer);
      this.clearStreakPop();
    });
  }

  private load(): void {
    this.request?.unsubscribe();
    this.error.set(false);
    this.loading.set(true);
    this.request = this.animalService.getAll().subscribe({
      next: (animals) => {
        this.loading.set(false);
        this.animals.set(animals.filter(isPublicAnimal));
        this.dropMissingFilters();
        if (!this.refreshPlan()) {
          if (this.dailyMode()) this.beginDaily();
          else this.startRound();
        }
      },
      error: () => {
        this.loading.set(false);
        this.error.set(true);
      },
    });
  }

  private withBroken(animals: readonly Animal[]): Animal[] {
    return animals.map((animal) =>
      this.brokenPhotos.has(animal.id) ? { ...animal, thumbnailUrl: null } : animal,
    );
  }

  private remapRound(round: QuizRound, byId: Map<number, Animal>): QuizRound | null {
    const answer = byId.get(round.answer.id);
    const choices = round.choices.map((choice) => byId.get(choice.id));
    if (!answer || choices.some((choice) => !choice)) return null;
    return {
      kind: round.kind,
      fact: round.fact,
      data: round.data,
      answer,
      choices: choices as Animal[],
    };
  }

  private refreshPlan(): boolean {
    const current = this.plan();
    if (!current) return false;
    const byId = new Map(this.withBroken(this.animals()).map((animal) => [animal.id, animal]));
    const remapped: QuizRound[] = [];
    for (const round of current) {
      const next = this.remapRound(round, byId);
      if (!next) return false;
      remapped.push(next);
    }
    this.plan.set(remapped);
    const active = remapped[this.index()];
    if (!active) return this.finished();
    this.round.set(active);
    return true;
  }

  private pool(): Animal[] {
    if (this.dailyMode()) return this.withBroken(this.animals());
    const filter = { taxonomicClass: this.classFilter(), habitatType: this.habitatFilter() };
    const missed = new Set(this.missedIds());
    return this.withBroken(this.animals())
      .filter((animal) => matchesFilter(animal, filter))
      .filter((animal) => !this.practiceMode() || missed.has(animal.id));
  }

  private sortedLabels(group: 'class' | 'habitat', values: (string | null)[]): string[] {
    const collator = new Intl.Collator('en');
    return distinctValues(values).sort(
      (a, b) =>
        this.displayLabel(group, a).localeCompare(this.displayLabel(group, b), 'en', {
          sensitivity: 'base',
          numeric: true,
        }) || collator.compare(a, b),
    );
  }

  private dropMissingFilters(): void {
    if (this.classFilter() && !this.classes().includes(this.classFilter()))
      this.classFilter.set('');
    if (this.habitatFilter() && !this.habitats().includes(this.habitatFilter())) {
      this.habitatFilter.set('');
    }
  }

  private rememberMissed(ids: number[]): void {
    this.missedIds.set(ids);
    saveMissedIds(ids);
  }

  private addMissed(id: number): void {
    if (this.missedIds().includes(id)) return;
    this.rememberMissed([...this.missedIds(), id]);
  }

  private recordRoundMiss(id: number): void {
    if (!this.roundMissedIds().includes(id)) {
      this.roundMissedIds.update((ids) => [...ids, id]);
    }
  }

  private clearMissed(id: number): void {
    if (!this.missedIds().includes(id)) return;
    const next = this.missedIds().filter((missed) => missed !== id);
    this.rememberMissed(next);
  }

  setClassFilter(value: string): void {
    if (this.dailyMode() || value === this.classFilter()) return;
    this.classFilter.set(value);
    if (value) this.optionsOpen.set(true);
    this.startRound();
  }

  setHabitatFilter(value: string): void {
    if (this.dailyMode() || value === this.habitatFilter()) return;
    this.habitatFilter.set(value);
    if (value) this.optionsOpen.set(true);
    this.startRound();
  }

  clearFilters(): void {
    this.classFilter.set('');
    this.habitatFilter.set('');
    this.startRound();
    this.focusLater(
      () => this.choiceButtons()[0]?.nativeElement ?? this.optionsButton()?.nativeElement,
    );
  }

  setPracticeMode(active: boolean): void {
    if (this.dailyMode() || active === this.practiceMode()) return;
    this.practiceMode.set(active);
    if (active) this.optionsOpen.set(true);
    this.startRound();
  }

  toggleOptions(): void {
    const open = !this.optionsOpen();
    this.optionsOpen.set(open);
  }

  onOptionsDocumentClick(event: MouseEvent): void {
    if (!this.optionsExpanded()) return;
    const root = this.optionsRoot()?.nativeElement;
    if (event.target instanceof Node) {
      const optionsButton = this.optionsButton()?.nativeElement;
      const panel = root?.querySelector('.quiz-options-panel');
      if (optionsButton?.contains(event.target) || panel?.contains(event.target)) return;
    }
    this.optionsOpen.set(false);
  }

  private closeOptions(): void {
    this.optionsOpen.set(false);
    this.optionsButton()?.nativeElement.focus();
  }

  setDailyMode(active: boolean): void {
    if (active === this.dailyMode()) {
      if (active) this.beginDaily();
      return;
    }
    if (active) {
      this.practiceMode.set(false);
      this.dailyMode.set(true);
      this.beginDaily();
      return;
    }
    this.dailyMode.set(false);
    this.startRound();
  }

  private beginDaily(): void {
    const date = quizDateKey();
    this.dailyBest.set(readDailyBest(date));
    const plan = buildDailyPlan(this.facts, this.withBroken(this.animals()), date);
    this.resetRoundState(plan);
  }

  private clearStreakPop(): void {
    if (this.streakPopTimer) clearTimeout(this.streakPopTimer);
    this.streakPopTimer = undefined;
    this.streakPop.set(false);
  }

  private resetRoundState(plan: QuizRound[] | null): void {
    this.clearStreakPop();
    this.plan.set(plan);
    this.index.set(0);
    this.finished.set(false);
    this.score.set(0);
    this.played.set(0);
    this.streak.set(0);
    this.runBestStreak.set(0);
    this.roundMissedIds.set([]);
    this.solutionShown.set(false);
    this.picked.set(null);
    this.round.set(plan?.[0] ?? null);
  }

  private finishRound(): void {
    this.finished.set(true);
    if (this.practiceMode() && this.missedIds().length === 0) this.practiceMode.set(false);
    if (!this.dailyMode()) {
      this.focusLater(() => this.resultCard()?.nativeElement);
      return;
    }
    const date = quizDateKey();
    const candidate: DailyBest = {
      date,
      score: this.score(),
      streak: this.runBestStreak(),
      total: this.progressTotal(),
    };
    if (isBetterDaily(candidate, this.dailyBest())) {
      this.dailyBest.set(candidate);
      saveDailyBest(candidate);
    } else {
      this.dailyBest.set(readDailyBest(date));
    }
    this.focusLater(() => this.resultCard()?.nativeElement);
  }

  private startRound(): void {
    const previous = new Set((this.plan() ?? []).map((round) => round.answer.id));
    const plan = buildRoundPlan(this.facts, this.pool(), this.random, QUIZ_ROUND_LENGTH, previous);
    this.resetRoundState(plan);
  }

  private focusLater(target: () => HTMLElement | undefined, preventScroll = false): void {
    afterNextRender(() => target()?.focus({ preventScroll }), { injector: this.injector });
  }

  choose(choice: Animal): void {
    const round = this.round();
    if (!round || this.answered() || this.finished()) return;
    this.picked.set(choice.id);
    this.played.update((n) => n + 1);
    if (choice.id === round.answer.id) {
      this.score.update((n) => n + 1);
      this.streak.update((n) => n + 1);
      this.streakPop.set(true);
      if (this.streakPopTimer) clearTimeout(this.streakPopTimer);
      this.streakPopTimer = setTimeout(() => {
        this.streakPop.set(false);
        this.streakPopTimer = undefined;
      }, 300);
      if (this.streak() > this.runBestStreak()) this.runBestStreak.set(this.streak());
      if (this.streak() > this.best()) {
        this.best.set(this.streak());
        saveBestStreak(this.best());
      }
      this.clearMissed(round.answer.id);
    } else {
      this.streak.set(0);
      this.clearStreakPop();
      this.recordRoundMiss(round.answer.id);
      this.addMissed(round.answer.id);
    }
    this.focusLater(() => this.nextButton()?.nativeElement);
  }

  next(): void {
    const plan = this.plan();
    if (this.finished() || !this.answered() || !plan) return;
    if (this.roundLast()) {
      this.finishRound();
      return;
    }
    const index = this.index() + 1;
    this.index.set(index);
    this.round.set(plan[index]);
    this.solutionShown.set(false);
    this.picked.set(null);
    this.focusLater(() => this.choiceButtons()[0]?.nativeElement, true);
    if (window.scrollY > 0) window.scrollTo(0, 0);
  }

  restart(): void {
    if (this.dailyMode()) {
      this.beginDaily();
    } else {
      this.startRound();
    }
    this.focusLater(() => this.choiceButtons()[0]?.nativeElement);
  }

  showSolution(): void {
    const round = this.round();
    if (!round || this.answered() || this.finished()) return;
    this.solutionShown.set(true);
    this.played.update((n) => n + 1);
    this.streak.set(0);
    this.clearStreakPop();
    this.recordRoundMiss(round.answer.id);
    this.addMissed(round.answer.id);
    this.focusLater(() => this.nextButton()?.nativeElement);
  }

  photoFailed(): void {
    const round = this.round();
    if (!round || this.finished()) return;
    const id = round.answer.id;
    if (this.photoSourceFor(round)?.selfHosted) {
      this.fallbackPhotos.update((ids) => new Set(ids).add(id));
      return;
    }
    this.brokenPhotos.add(id);
  }

  openPhotoLightbox(round: QuizRound, opener: HTMLButtonElement): void {
    const source = this.photoSourceFor(round);
    if (!source) return;
    this.lightboxImage.set({
      id: round.answer.id,
      url: source.src,
      caption: null,
      attribution: null,
      sourcePageUrl: null,
      licenseName: null,
      licenseUrl: null,
      media: null,
    });
    afterNextRender(() => this.quizLightbox()?.openFrom(opener), { injector: this.injector });
  }

  onKey(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.optionsExpanded()) {
      event.preventDefault();
      this.closeOptions();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || this.answered() || this.finished()) {
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    if (
      target?.closest(
        'input, textarea, select, button.share-best, button.show-solution, [contenteditable="true"]',
      )
    ) {
      return;
    }
    const choice = this.round()?.choices[Number(event.key) - 1];
    if (!choice) return;
    event.preventDefault();
    this.choose(choice);
  }

  resultText(round: QuizRound): string {
    if (this.picked() === null) {
      return `It is the ${round.answer.commonName}.`;
    }
    return this.correct()
      ? `Correct! It is the ${round.answer.commonName}.`
      : `Not quite. It is the ${round.answer.commonName}.`;
  }

  questionText(round: QuizRound): string {
    if (round.kind === 'photo') return 'Which animal is this?';
    if (round.kind === 'data' && round.data) return dataQuestionText(round.data);
    return round.fact?.question ?? '';
  }

  dataReveal(round: QuizRound) {
    return buildDataReveal(round);
  }

  photoAlt(round: QuizRound): string {
    return round.kind === 'photo' && !this.answered()
      ? 'Photo shown with this question'
      : round.answer.commonName;
  }

  factText(round: QuizRound): string {
    return round.fact?.fact ?? '';
  }

  photoUrl(round: QuizRound): string | null {
    return this.photoSourceFor(round)?.src ?? null;
  }

  protected photoSourceFor(round: QuizRound): PhotoSource | null {
    const id = round.answer.id;
    if (this.brokenPhotos.has(id)) return null;
    const media = this.fallbackPhotos().has(id) ? null : round.answer.thumbnail;
    return photoSource(round.answer.thumbnailUrl, media);
  }

  emptyText(): string {
    if (this.dailyMode()) return "Not enough matching facts for today's challenge.";
    return this.practiceMode()
      ? 'Not enough missed animals to practice. The quiz needs four different names and a matching fact.'
      : 'Not enough animals for this filter. The quiz needs four different names and a matching fact.';
  }

  dailyBestText(): string {
    const best = this.dailyBest();
    if (!best) return '';
    return `Today's best: ${best.score}/${best.total}`;
  }

  dailyDoneText(): string {
    return `Daily challenge complete! You got ${this.score()}/${this.progressTotal()}.`;
  }

  nextLabel(): string {
    if (this.roundLast()) {
      return 'See results';
    }
    return 'Next question';
  }

  progressDotText(dot: {
    index: number;
    state: 'correct' | 'wrong' | 'current' | 'upcoming';
  }): string {
    const question = `Question ${dot.index + 1} of ${this.progressTotal()}`;
    if (dot.state === 'correct') return `${question}, answered correctly`;
    if (dot.state === 'wrong') return `${question}, answered incorrectly`;
    return question;
  }

  quizLink(): string {
    return quizShareUrl();
  }

  dailyDateLabel(): string {
    return formatQuizDate(quizDateKey());
  }

  async shareDaily(): Promise<void> {
    if (this.shareLock || !this.dailyMode() || !this.finished()) return;
    await this.share(this.dailyShareCard(), 'daily');
  }

  async shareBest(): Promise<void> {
    if (this.shareLock || this.best() <= 0) return;
    await this.share(this.bestShareCard(), 'best');
  }

  private dailyShareCard(): QuizShareCard {
    const date = this.dailyDateLabel();
    const score = this.score();
    const streak = this.runBestStreak();
    return {
      title: 'Unusual Animals · Daily challenge',
      text: `Unusual Animals daily challenge on ${date}: ${score}/${this.progressTotal()}. Streak ${streak}.`,
      url: this.quizLink(),
      kicker: 'Unusual Animals · Daily challenge',
      date,
      scoreLabel: 'Score',
      score: `${score}/${this.progressTotal()}`,
      streakLabel: 'Streak',
      streak: String(streak),
      filename: 'unusual-animals-daily.png',
    };
  }

  private bestShareCard(): QuizShareCard {
    const streak = String(this.best());
    return {
      title: 'Unusual Animals · Best streak',
      text: `My best streak on the Unusual Animals quiz is ${streak}.`,
      url: this.quizLink(),
      kicker: 'Unusual Animals · Best streak',
      date: 'Fact quiz',
      scoreLabel: 'Best streak',
      score: streak,
      streakLabel: '',
      streak: '',
      filename: 'unusual-animals-streak.png',
    };
  }

  private async share(card: QuizShareCard, which: 'daily' | 'best'): Promise<void> {
    this.shareLock = which;
    try {
      let file: File | null = null;
      try {
        file = this.cardFile(card);
      } catch {
        file = null;
      }
      const outcome = await shareQuizCard(card, file);
      if (outcome === 'cancelled') return;
      this.setShareStatus(
        which,
        outcome === 'copied' ? 'copied' : outcome === 'error' ? 'error' : null,
      );
    } finally {
      this.shareLock = null;
    }
  }

  private shareMessage(status: 'copied' | 'error' | null): string {
    if (status === 'copied') return 'Copied to clipboard';
    if (status === 'error') return 'Could not share or copy';
    return '';
  }

  private setShareStatus(which: 'daily' | 'best', status: 'copied' | 'error' | null): void {
    clearTimeout(this.shareTimers.get(which));
    const target = which === 'daily' ? this.dailyShareStatus : this.bestShareStatus;
    target.set(status);
    if (status) {
      this.shareTimers.set(
        which,
        setTimeout(() => target.set(null), QUIZ_SHARE_STATUS_MS),
      );
    }
  }
}

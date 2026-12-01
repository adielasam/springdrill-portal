// Static WAEC question packs: fetched from /waec-packs/*.json (bundled with
// the site, cached by the service worker so practice works fully offline).
// Mirrors app/jamb-practice/packs.ts, but WAEC objective questions have
// FIVE options (A–E), so the shuffle and answer index run 0–4. The packs
// are original practice questions modelled on the WAEC syllabus, not past
// questions; see public/waec-packs/.

export type PackSubject =
  | "mathematics"
  | "english"
  | "biology"
  | "chemistry"
  | "physics"
  | "economics"
  | "government"
  | "further-mathematics"
  | "literature"
  | "geography"
  | "commerce"
  | "accounting"
  | "agricultural-science"
  | "crs"
  | "marketing"
  | "foods-nutrition"
  | "health-education"
  | "technical-drawing"
  | "citizenship-heritage"
  | "catering-craft"
  | "digital-technology";

export interface PackQuestion {
  id: string;
  year: string;
  topic: string;
  text: string;
  options: string[];
  answer: number; // index into options (0-4)
  explanation: string;
}

export interface Pack {
  subject: string;
  version: number;
  questions: PackQuestion[];
}

// A question as served in a run: options shuffled, answer index remapped.
// Explanations never reference an option letter, so shuffling is safe.
export interface RunQuestion {
  id: string;
  year: string;
  topic: string;
  text: string;
  options: string[];
  answer: number;
  explanation: string;
  subjectSlug?: PackSubject;
  subjectLabel?: string;
}

export const PACK_SUBJECTS: { slug: PackSubject; label: string }[] = [
  { slug: "mathematics", label: "Mathematics" },
  { slug: "english", label: "English Language" },
  { slug: "biology", label: "Biology" },
  { slug: "chemistry", label: "Chemistry" },
  { slug: "physics", label: "Physics" },
  { slug: "economics", label: "Economics" },
  { slug: "government", label: "Government" },
  { slug: "further-mathematics", label: "Further Mathematics" },
  { slug: "literature", label: "Literature in English" },
  { slug: "geography", label: "Geography" },
  { slug: "commerce", label: "Commerce" },
  { slug: "accounting", label: "Financial Accounting" },
  { slug: "agricultural-science", label: "Agricultural Science" },
  { slug: "crs", label: "CRS" },
  { slug: "marketing", label: "Marketing" },
  { slug: "foods-nutrition", label: "Foods & Nutrition" },
  { slug: "health-education", label: "Health Education" },
  { slug: "technical-drawing", label: "Technical Drawing" },
  { slug: "citizenship-heritage", label: "Citizenship & Heritage Studies" },
  { slug: "catering-craft", label: "Catering Craft" },
  { slug: "digital-technology", label: "Digital Technology" },
];

export const PACK_YEARS = ["2025"];

const packCache = new Map<PackSubject, Promise<Pack>>();

export function loadPack(subject: PackSubject): Promise<Pack> {
  let pending = packCache.get(subject);
  if (!pending) {
    pending = fetch(`/waec-packs/${subject}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`Pack ${subject} failed to load (${res.status}).`);
        return res.json() as Promise<Pack>;
      })
      .then((pack) => {
        if (!pack || !Array.isArray(pack.questions) || pack.questions.length === 0) {
          throw new Error(`Pack ${subject} is empty.`);
        }
        return pack;
      })
      .catch((err) => {
        // Don't cache failures: a retry after reconnecting must refetch.
        packCache.delete(subject);
        throw err;
      });
    packCache.set(subject, pending);
  }
  return pending;
}

function shuffle<T>(items: T[]): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Shuffle one question's options and remap its answer index. Shared by
// every run builder so option order is always freshly random.
function toRunQuestion(
  q: PackQuestion,
  subjectSlug?: PackSubject,
  subjectLabel?: string,
): RunQuestion {
  const order = shuffle([0, 1, 2, 3, 4]);
  return {
    id: q.id,
    year: q.year,
    topic: q.topic,
    text: q.text,
    options: order.map((i) => q.options[i]),
    answer: order.indexOf(q.answer),
    explanation: q.explanation,
    ...(subjectSlug ? { subjectSlug, subjectLabel } : {}),
  };
}

// Build one run: filter by year ("RANDOM" = all years), shuffle the pool,
// take `size` questions (or fewer when the pool is smaller), shuffle each
// question's options and remap its answer index.
export function buildRun(
  pack: Pack,
  year: string,
  size: number,
): { questions: RunQuestion[]; available: number } {
  const pool = year === "RANDOM" ? pack.questions : pack.questions.filter((q) => q.year === year);
  const picked = shuffle(pool).slice(0, size);
  return { questions: picked.map((q) => toRunQuestion(q)), available: pool.length };
}

// True when all packs are already in a Cache Storage cache (i.e. the
// service worker has saved them for offline use).
export async function packsSavedForOffline(): Promise<boolean> {
  try {
    if (typeof caches === "undefined") return false;
    for (const subject of PACK_SUBJECTS) {
      const hit = await caches.match(`/waec-packs/${subject.slug}.json`, { ignoreSearch: true });
      if (!hit) return false;
    }
    return true;
  } catch {
    return false;
  }
}

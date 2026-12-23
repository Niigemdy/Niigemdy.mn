// Server-only: reads /data at build time. Never import this from a client component.
import fs from 'node:fs';
import path from 'node:path';
import { TOPICS, LEVELS, levelByKey } from '@/config/site';

const DATA = path.join(process.cwd(), 'data');

function readDir(dir) {
  const full = path.join(DATA, dir);
  if (!fs.existsSync(full)) return [];
  // Read JSON files directly in the folder and one level of year subfolders
  // (e.g. data/exams/2026/A.json), so both layouts keep working.
  const files = [];
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.json') && !entry.name.startsWith('_')) {
      files.push(path.join(full, entry.name));
    } else if (entry.isDirectory()) {
      for (const sub of fs.readdirSync(path.join(full, entry.name))) {
        if (sub.endsWith('.json') && !sub.startsWith('_')) {
          files.push(path.join(full, entry.name, sub));
        }
      }
    }
  }
  return files.sort().map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
}

/* ── Exams ─────────────────────────────────────────────── */
export function getAllExams() {
  return readDir('exams').sort(
    (a, b) => b.year - a.year || String(a.variant).localeCompare(String(b.variant))
  );
}
export const getExam = (id) => getAllExams().find((e) => e.id === id) || null;

export function getExamMetas() {
  return getAllExams().map((e) => ({
    id: e.id,
    year: e.year,
    variant: String(e.variant),
    title: e.title,
    free: !!e.free,
    durationMinutes: e.durationMinutes || null,
    count: e.questions.length,
    topics: [...new Set(e.questions.map((q) => q.topic).filter(Boolean))],
  }));
}

/* ── Exercises ─────────────────────────────────────────── */
function exerciseFiles() {
  return readDir('exercises');
}

// Config topics first (so empty ones show "Удахгүй"), then any extra files.
export function getTopicMetas() {
  const files = new Map(exerciseFiles().map((f) => [f.topicId, f]));
  const known = TOPICS.map((t) => ({ ...t, file: files.get(t.id) }));
  const extra = [...files.values()]
    .filter((f) => !TOPICS.some((t) => t.id === f.topicId))
    .map((f) => ({ id: f.topicId, name: f.topic || f.topicId, emoji: '📚', file: f }));

  return [...known, ...extra].map(({ file, ...t }) => {
    const levels = LEVELS.map((l) => {
      const lv = file?.levels?.[l.key];
      const qs = lv?.questions || [];
      return { key: l.key, count: qs.length, ids: qs.map((q) => q.id), free: !!lv?.free };
    });
    return { ...t, levels, available: levels.some((l) => l.count > 0) };
  });
}

export function getExerciseSet(topicId, levelKey) {
  const file = exerciseFiles().find((f) => f.topicId === topicId);
  const lv = file?.levels?.[levelKey];
  if (!lv?.questions?.length) return null;
  const known = TOPICS.find((t) => t.id === topicId);
  return {
    topicId,
    topicName: known?.name || file.topic || topicId,
    level: levelKey,
    levelLabel: levelByKey(levelKey)?.label || levelKey,
    free: !!lv.free,
    questions: lv.questions,
  };
}

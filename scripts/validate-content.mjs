// Validates every JSON file in /data before build (referenced by package.json).
// Usage: node scripts/validate-content.mjs
import fs from 'node:fs';
import path from 'node:path';

const DATA = path.join(process.cwd(), 'data');
const errors = [];
const stats = { exams: 0, questions: 0, exercises: 0, exerciseQuestions: 0 };

function fail(file, msg) {
  errors.push(`${file}: ${msg}`);
}

/* ── Exams: data/exams/<id>.json ─────────────────────────────── */
function validateExam(file, json) {
  // id must equal the filename relative to data/exams (subfolder name + filename)
  const rel = path.relative(path.join(process.cwd(), 'data', 'exams'), file);
  const id = rel.replace(/\.json$/, '').replace(/[/\\]/g, '-');
  stats.exams += 1;
  if (json.id !== id) fail(file, `"id" (${json.id}) must equal filename (${id})`);
  if (typeof json.year !== 'number') fail(file, '"year" must be a number');
  if (!json.variant) fail(file, '"variant" is required');
  if (!json.title) fail(file, '"title" is required');
  if (json.durationMinutes != null && typeof json.durationMinutes !== 'number')
    fail(file, '"durationMinutes" must be a number or null');
  if (!Array.isArray(json.questions) || json.questions.length === 0)
    fail(file, '"questions" must be a non-empty array');

  const seen = new Set();
  (json.questions || []).forEach((q, i) => {
    stats.questions += 1;
    const at = `"questions[${i}]"`;
    if (!q.id || seen.has(q.id)) fail(file, `${at} id "${q.id}" missing or duplicated`);
    seen.add(q.id);
    if (!q.text) fail(file, `${at} is missing "text"`);
    if (!Array.isArray(q.options) || q.options.length < 2) fail(file, `${at} needs ≥2 "options"`);
    const letters = 'ABCDEF'.slice(0, q.options?.length || 0);
    if (!q.answer || !letters.includes(q.answer))
      fail(file, `${at} "answer" ("${q.answer}") must be one of ${letters.split('').join('/')}`);
    if (!q.explanation) fail(file, `${at} is missing "explanation"`);
    if (q.image != null && typeof q.image !== 'string') fail(file, `${at} "image" must be a string path or null`);
  });
}

/* ── Exercises: data/exercises/<topicId>.json ────────────────── */
function validateExercises(file, json) {
  stats.exercises += 1;
  if (!json.topicId) fail(file, '"topicId" is required');
  if (!json.topic) fail(file, '"topic" is required');
  if (!json.levels || typeof json.levels !== 'object') fail(file, '"levels" is required');

  for (const [levelKey, level] of Object.entries(json.levels)) {
    if (!['EASY', 'MEDIUM', 'HARD'].includes(levelKey))
      fail(file, `unknown level "${levelKey}" (use EASY/MEDIUM/HARD)`);
    const qs = level?.questions;
    if (!Array.isArray(qs)) {
      fail(file, `"levels.${levelKey}.questions" must be an array`);
      continue;
    }
    const seen = new Set();
    qs.forEach((q, i) => {
      stats.exerciseQuestions += 1;
      const at = `"levels.${levelKey}.questions[${i}]"`;
      if (!q.id || seen.has(q.id)) fail(file, `${at} id "${q.id}" missing or duplicated`);
      seen.add(q.id);
      if (!q.text) fail(file, `${at} is missing "text"`);
      if (!Array.isArray(q.options) || q.options.length < 2) fail(file, `${at} needs ≥2 "options"`);
      const letters = 'ABCDEF'.slice(0, q.options?.length || 0);
      if (!q.answer || !letters.includes(q.answer))
        fail(file, `${at} "answer" ("${q.answer}") must be one of ${letters.split('').join('/')}`);
      if (!q.explanation) fail(file, `${at} is missing "explanation"`);
    });
  }
}

/* ── Walk /data (incl. one level of year subfolders) ─────────── */
function walk() {
  const exams = path.join(DATA, 'exams');
  if (fs.existsSync(exams)) {
    for (const entry of fs.readdirSync(exams, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.json') && !entry.name.startsWith('_')) {
        validateJSON(path.join(exams, entry.name), validateExam);
      } else if (entry.isDirectory()) {
        for (const sub of fs.readdirSync(path.join(exams, entry.name))) {
          if (sub.endsWith('.json') && !sub.startsWith('_')) {
            validateJSON(path.join(exams, entry.name, sub), validateExam);
          }
        }
      }
    }
  }
  const exercises = path.join(DATA, 'exercises');
  if (fs.existsSync(exercises)) {
    for (const entry of fs.readdirSync(exercises, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.json') && !entry.name.startsWith('_')) {
        validateJSON(path.join(exercises, entry.name), validateExercises);
      } else if (entry.isDirectory()) {
        for (const sub of fs.readdirSync(path.join(exercises, entry.name))) {
          if (sub.endsWith('.json') && !sub.startsWith('_')) {
            validateJSON(path.join(exercises, entry.name, sub), validateExercises);
          }
        }
      }
    }
  }
}

function validateJSON(file, validator) {
  let json;
  try {
    json = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    fail(path.relative(process.cwd(), file), `invalid JSON — ${e.message}`);
    return;
  }
  validator(path.relative(process.cwd(), file), json);
}

walk();

if (errors.length) {
  console.error(`\n✖ ${errors.length} content error(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(
  `✔ content OK: ${stats.exams} exam(s), ${stats.questions} exam question(s), ` +
    `${stats.exercises} exercise file(s), ${stats.exerciseQuestions} exercise question(s)`
);

import topics from './topics.json';

export const SITE = {
  name: 'ЭЕШ Нийгэм',
  slogan: 'Өнөөдрийн түвшнээсээ маргаашийн амжилт руу.',
  description:
    'Нийгмийн ухааны ЭЕШ-д бэлдэх тест, дасгал. Өмнөх жилүүдийн хувилбар, сэдэв сэдвээр тайлбартай.',
};

export const SLOGAN = SITE.slogan;

export const TOPICS = topics;
export const topicName = (id) => TOPICS.find((t) => t.id === id)?.name || id;

// Difficulty levels. Keys must match the keys used in data/exercises/*.json.
// Tailwind classes are written in full so they are never purged.
export const LEVELS = [
  {
    key: 'EASY',
    label: 'Хялбар',
    hint: 'Суурь ойлголт, нэр томьёо, үндсэн баримт.',
    badge: 'bg-emerald-100 text-emerald-800',
    bar: 'bg-emerald-400',
  },
  {
    key: 'MEDIUM',
    label: 'Дунд',
    hint: 'Ойлголтуудыг харьцуулах, жишээнд хэрэглэх.',
    badge: 'bg-amber-100 text-amber-800',
    bar: 'bg-amber-400',
  },
  {
    key: 'HARD',
    label: 'Хэцүү',
    hint: 'Нарийн ялгаа, шүүн дүгнэх, онолын хэрэглээ.',
    badge: 'bg-rose-100 text-rose-800',
    bar: 'bg-rose-400',
  },
];
export const levelByKey = (key) => LEVELS.find((l) => l.key === key);

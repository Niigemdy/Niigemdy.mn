import { notFound } from 'next/navigation';
import Gate from '@/components/Gate';
import Quiz from '@/components/Quiz';
import { getExerciseSet, getTopicMetas } from '@/lib/content';

export const dynamicParams = false;

export function generateStaticParams() {
  return getTopicMetas().flatMap((t) =>
    t.levels.filter((l) => l.count > 0).map((l) => ({ topic: t.id, difficulty: l.key.toLowerCase() }))
  );
}

export function generateMetadata({ params }) {
  const set = getExerciseSet(params.topic, params.difficulty.toUpperCase());
  return { title: set ? `${set.topicName}, ${set.levelLabel}` : 'Дасгал' };
}

export default function DrillPage({ params }) {
  const set = getExerciseSet(params.topic, params.difficulty.toUpperCase());
  if (!set) notFound();
  return (
    <Gate free={set.free}>
      <Quiz
        mode="drill"
        setKey={`${set.topicId}/${set.level}`}
        title={`${set.topicName}, ${set.levelLabel}`}
        backHref="/practice"
        questions={set.questions}
      />
    </Gate>
  );
}

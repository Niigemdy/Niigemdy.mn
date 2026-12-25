import { notFound } from 'next/navigation';
import Link from 'next/link';
import Quiz from '@/components/Quiz';
import { getExerciseSet } from '@/lib/content';
import { currentUser, isPremium } from '@/lib/api-core';

export const dynamic = 'force-dynamic';

export function generateMetadata({ params }) {
  const set = getExerciseSet(params.topic, params.difficulty.toUpperCase());
  return { title: set ? `${set.topicName}, ${set.levelLabel}` : 'Дасгал' };
}

// Server-side gated: premium drill questions never reach a visitor
// without an active premium membership.
export default async function DrillPage({ params }) {
  const set = getExerciseSet(params.topic, params.difficulty.toUpperCase());
  if (!set) notFound();

  const user = await currentUser();
  const premium = user ? await isPremium(user.id) : false;

  if (set.free || premium) {
    return (
      <Quiz
        mode="drill"
        setKey={`${set.topicId}/${set.level}`}
        title={`${set.topicName}, ${set.levelLabel}`}
        backHref="/practice"
        questions={set.questions}
      />
    );
  }

  return (
    <div className="card space-y-4 p-6 text-center">
      <div className="text-4xl">🔒</div>
      <h1 className="text-lg font-extrabold">Энэ дасгал түгжээтэй байна</h1>
      <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
        Premium багцаар бүх түвшний дасгал, тайлбар нээгдэнэ.
      </p>
      <Link href="/unlock" className="btn btn-primary w-full">Эрх нээх</Link>
      <Link href="/login" className="btn btn-soft w-full">Нэвтрэх</Link>
    </div>
  );
}

import { notFound } from 'next/navigation';
import Link from 'next/link';
import Quiz from '@/components/Quiz';
import { getExam } from '@/lib/content';
import { currentUser, isPremium } from '@/lib/api-core';

export const dynamic = 'force-dynamic';

export function generateMetadata({ params }) {
  return { title: getExam(params.id)?.title || 'Тест' };
}

// Server-side gated: the premium question payload is NEVER sent to a
// visitor without an active premium membership. The Gate component was
// the old client-side check; this page now decides on the server.
export default async function ExamPage({ params }) {
  const exam = getExam(params.id);
  if (!exam) notFound();

  const user = await currentUser();
  const premium = user ? await isPremium(user.id) : false;

  if (exam.free || premium) {
    return (
      <Quiz
        mode="exam"
        examId={exam.id}
        title={exam.title}
        backHref="/exams"
        questions={exam.questions}
        timeLimitSec={exam.durationMinutes ? exam.durationMinutes * 60 : null}
      />
    );
  }

  return (
    <div className="card space-y-4 p-6 text-center">
      <div className="text-4xl">🔒</div>
      <h1 className="text-lg font-extrabold">Энэ сорил түгжээтэй байна</h1>
      <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
        {user
          ? 'Таны эрх хүрэхгүй байна. Premium багцаар бүх хувилбар нээгдэнэ.'
          : 'Premium эрхтэй бол бүх хувилбар, бүх тайлбар нээгдэнэ.'}
      </p>
      <Link href="/unlock" className="btn btn-primary w-full">Эрх нээх</Link>
      <Link href="/login" className="btn btn-soft w-full">Нэвтрэх</Link>
    </div>
  );
}

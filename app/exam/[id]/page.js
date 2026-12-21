import { notFound } from 'next/navigation';
import Gate from '@/components/Gate';
import Quiz from '@/components/Quiz';
import { getAllExams, getExam } from '@/lib/content';

export const dynamicParams = false;

export const generateStaticParams = () => getAllExams().map((e) => ({ id: e.id }));

export function generateMetadata({ params }) {
  return { title: getExam(params.id)?.title || 'Тест' };
}

export default function ExamPage({ params }) {
  const exam = getExam(params.id);
  if (!exam) notFound();
  return (
    <Gate free={!!exam.free}>
      <Quiz
        mode="exam"
        examId={exam.id}
        title={exam.title}
        backHref="/exams"
        questions={exam.questions}
        timeLimitSec={exam.durationMinutes ? exam.durationMinutes * 60 : null}
      />
    </Gate>
  );
}

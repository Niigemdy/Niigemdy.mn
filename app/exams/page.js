import Hub from '@/components/Hub';
import { getExamMetas, getTopicMetas } from '@/lib/content';

export const metadata = { title: 'Тест' };

export default function ExamsPage() {
  return <Hub exams={getExamMetas()} topics={getTopicMetas()} initialTab="test" />;
}

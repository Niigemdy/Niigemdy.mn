import Hub from '@/components/Hub';
import { getExamMetas, getTopicMetas } from '@/lib/content';

export const metadata = { title: 'Дасгал' };

export default function PracticePage() {
  return <Hub exams={getExamMetas()} topics={getTopicMetas()} initialTab="practice" />;
}

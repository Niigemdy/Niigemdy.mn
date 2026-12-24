'use client';
import Link from 'next/link';
import { useAccess } from '@/lib/storage';
import { Skeleton } from '@/components/ui';

// Shows its children when the set is free or the visitor has an active plan.
export default function Gate({ free, children }) {
  const { ready, active, planType } = useAccess();
  if (free || active) return children;
  if (!ready) return <Skeleton />;
  return (
    <div className="card space-y-4 p-6 text-center">
      <div className="text-4xl">🔒</div>
      <h1 className="text-lg font-extrabold">Энэ хэсэг түгжээтэй байна</h1>
      <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
        {planType
          ? 'Таны эрхийн хугацаа дууссан байна. Шинэ код авч дахин идэвхжүүлнэ үү.'
          : 'Төлбөртэй эрх идэвхжүүлснээр бүх хувилбар, бүх түвшний дасгал нээгдэнэ.'}
      </p>
      <Link href="/unlock" className="btn btn-primary w-full">Эрх нээх</Link>
      <Link href="/exams" className="btn btn-soft w-full">Үнэгүй сорил руу буцах</Link>
    </div>
  );
}

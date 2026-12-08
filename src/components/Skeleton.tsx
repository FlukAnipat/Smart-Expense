export default function Skeleton({ full = false }: { full?: boolean }) {
  return <div className={`app-skeleton ${full ? 'full' : ''}`} role="status" aria-label="กำลังโหลด">
    <span className="skeleton-line" /><span className="skeleton-card" /><span className="skeleton-card short" />
    <span className="skeleton-line" />
    {[1, 2, 3, 4].map(n => <div className="skeleton-row" key={n}><i /><span /><b /></div>)}
    <span className="sr-only">กำลังโหลดข้อมูลของคุณ</span>
  </div>
}

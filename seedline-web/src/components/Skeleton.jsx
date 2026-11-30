export default function Skeleton({ h = 16, w = '100%' }) {
  return <div className="skel" style={{ height: h, width: w }} aria-hidden="true" />;
}

export function CardSkeleton({ lines = 3 }) {
  return (
    <div className="skel-group" role="status">
      <span className="sr">Loading</span>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} h={i === 0 ? 28 : 16} w={i === 0 ? '45%' : `${92 - i * 6}%`} />
      ))}
    </div>
  );
}

export default function Meter({ frac, text, color }) {
  const v = Math.min(1, Math.max(0, Number(frac) || 0));
  return (
    <div className="meter">
      <span className="meter-n">{text}</span>
      <span className="bar"><i style={{ width: `${v * 100}%`, '--c': color }} /></span>
    </div>
  );
}

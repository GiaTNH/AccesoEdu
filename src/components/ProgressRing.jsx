export function ProgressRing({ value = 0, size = 64, stroke = 6, color = '#4B2A78', bg = '#EFE6FA' }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (Math.min(100, Math.max(0, value)) / 100) * circ;
  const fs = size < 56 ? '0.65rem' : size < 80 ? '0.75rem' : '0.875rem';
  return (
    <div className="progress-ring" style={{ width: size, height: size }} role="img" aria-label={`Progreso: ${value}%`}>
      <svg width={size} height={size} aria-hidden="true">
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={bg} strokeWidth={stroke} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.5s ease' }} />
      </svg>
      <span className="progress-ring-label" style={{ fontSize: fs, color }}>{value}%</span>
    </div>
  );
}

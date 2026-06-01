interface Props {
  color?: string;
  active?: boolean;
  className?: string;
}

// Scrolling ECG-style trace. Goes flat-line styling when inactive (paused/down).
export function HeartbeatLine({ color = '#34d399', active = true, className = '' }: Props) {
  const path = active
    ? 'M0 20 H40 l6 -14 l6 28 l6 -14 H120 l6 -14 l6 28 l6 -14 H240'
    : 'M0 20 H240';
  return (
    <svg
      viewBox="0 0 240 40"
      preserveAspectRatio="none"
      className={`h-10 w-full ${className}`}
      aria-hidden
    >
      <defs>
        <linearGradient id={`ecg-fade-${color}`} x1="0" x2="1">
          <stop offset="0" stopColor={color} stopOpacity="0" />
          <stop offset="0.5" stopColor={color} stopOpacity="1" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d={path}
        fill="none"
        stroke={`url(#ecg-fade-${color})`}
        strokeWidth={active ? 2 : 1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={active ? 'animate-ecg' : ''}
        opacity={active ? 1 : 0.4}
      />
    </svg>
  );
}

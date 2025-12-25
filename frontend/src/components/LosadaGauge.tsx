interface LosadaGaugeProps {
  value: number | null;
  effectiveness: string;
  size?: 'sm' | 'md' | 'lg';
}

const effectivenessColors: Record<string, string> = {
  excellent: 'text-green-600',
  good: 'text-blue-600',
  needs_improvement: 'text-yellow-600',
  critical: 'text-red-600',
  insufficient_data: 'text-gray-400',
};

const effectivenessBg: Record<string, string> = {
  excellent: 'bg-green-100',
  good: 'bg-blue-100',
  needs_improvement: 'bg-yellow-100',
  critical: 'bg-red-100',
  insufficient_data: 'bg-gray-100',
};

const effectivenessLabels: Record<string, string> = {
  excellent: 'Отлично',
  good: 'Хорошо',
  needs_improvement: 'Требует улучшения',
  critical: 'Критично',
  insufficient_data: 'Нет данных',
};

const sizeClasses = {
  sm: 'w-16 h-16 text-lg',
  md: 'w-24 h-24 text-2xl',
  lg: 'w-32 h-32 text-3xl',
};

export default function LosadaGauge({ value, effectiveness, size = 'md' }: LosadaGaugeProps) {
  const colorClass = effectivenessColors[effectiveness] || effectivenessColors.insufficient_data;
  const bgClass = effectivenessBg[effectiveness] || effectivenessBg.insufficient_data;
  const label = effectivenessLabels[effectiveness] || 'Нет данных';

  return (
    <div className="flex flex-col items-center">
      <div
        className={`${sizeClasses[size]} ${bgClass} rounded-full flex items-center justify-center font-bold ${colorClass}`}
      >
        {value !== null ? value.toFixed(1) : '—'}
      </div>
      <span className={`mt-2 text-sm font-medium ${colorClass}`}>
        {label}
      </span>
    </div>
  );
}

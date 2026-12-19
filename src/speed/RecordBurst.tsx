import { useEffect, useState, type CSSProperties } from 'react';
import { Trophy } from 'lucide-react';
import './record.css';

const colors = ['#65e8ad', '#ffca59', '#f8faff', '#70b6ff', '#ff896e'];

export function RecordBurst({ variation }: { variation: number }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timeout = window.setTimeout(() => setVisible(false), 2300);
    return () => clearTimeout(timeout);
  }, []);
  if (!visible) return null;
  return (
    <div className="st-burst" data-variation={variation} role="status">
      <strong>
        <Trophy size={16} />
        Personal best
      </strong>
      {Array.from({ length: 44 }, (_, i) => {
        const side = i % 2 ? -1 : 1;
        const t = ((i * 17) % 43) / 43;
        const spread = variation === 2 ? 40 - t * 34 : 5 + t * 39;
        return (
          <i
            key={i}
            aria-hidden
            style={
              {
                background: colors[i % colors.length],
                '--start': (variation === 2 ? side * 44 : side * 10) + 'cqw',
                '--x': side * spread + 'cqw',
                '--rise': -(15 + ((i * 13) % 30)) + 'cqh',
                '--spin': side * (160 + i * 19) + 'deg',
                animationDelay: (i % 7) * 32 + 'ms',
                animationDuration: 1150 + (i % 5) * 130 + 'ms',
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
}

import { Box, Timer } from 'lucide-react';
import { LogoMark } from './ui/Logo';
export function Modes({ timer = false }: { timer?: boolean }) {
  return (
    <div
      className="studio-identity"
      onClick={(e) => {
        if (e.detail) (e.target as Element).closest('a')?.blur();
      }}
    >
      <a
        className="brand"
        href="#"
        aria-label="CUBELAB home"
        onClick={(e) => {
          if (!timer) e.preventDefault();
        }}
      >
        <LogoMark size={30} />
        <span className="brand__word">CUBELAB</span>
      </a>
      <nav className="studio-modes" data-timer={timer} aria-label="Studio">
        <a href="#" aria-label="Virtual Studio" aria-current={!timer ? 'page' : undefined}>
          <Box size={15} />
          <span>Virtual Studio</span>
        </a>
        <a href="#/timer" aria-label="Speed Timer" aria-current={timer ? 'page' : undefined}>
          <Timer size={16} />
          <span>Speed Timer</span>
        </a>
      </nav>
    </div>
  );
}

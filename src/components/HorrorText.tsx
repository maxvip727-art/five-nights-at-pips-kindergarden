import { useEffect, useState } from 'react';

interface HorrorTextProps {
  text: string;
  className?: string;
  staggerMs?: number;
  baseDelayMs?: number;
  flicker?: boolean;
}

const JOINING_OR_COMBINING_RE =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0900-\u0DFF\u0E00-\u109F\u1780-\u17FF]/;

export function HorrorText({
  text,
  className = '',
  staggerMs = 28,
  baseDelayMs = 0,
  flicker = true,
}: HorrorTextProps) {
  const [glitchIdx, setGlitchIdx] = useState<number | null>(null);
  const preserveWordJoining = JOINING_OR_COMBINING_RE.test(text);
  const tokens = preserveWordJoining
    ? text.split(/(\s+)/).filter((part) => part.length > 0)
    : Array.from(text);

  useEffect(() => {
    if (!flicker || text.length === 0) return;

    const currentTokens = JOINING_OR_COMBINING_RE.test(text)
      ? text.split(/(\s+)/).filter((part) => part.length > 0)
      : Array.from(text);

    let resetTimer: ReturnType<typeof setTimeout> | null = null;
    const triggerFlicker = () => {
      const validIndices: number[] = [];
      for (let i = 0; i < currentTokens.length; i++) {
        if (currentTokens[i] && currentTokens[i].trim() !== '') validIndices.push(i);
      }
      if (validIndices.length === 0) return;
      const pick = validIndices[Math.floor(Math.random() * validIndices.length)];
      setGlitchIdx(pick);
      resetTimer = setTimeout(() => {
        setGlitchIdx(null);
      }, 280 + Math.random() * 240);
    };

    const interval = setInterval(triggerFlicker, 1900 + Math.random() * 1400);
    return () => {
      clearInterval(interval);
      if (resetTimer) clearTimeout(resetTimer);
    };
  }, [text, flicker]);

  const effectiveStagger = preserveWordJoining ? Math.max(staggerMs * 2, 55) : staggerMs;

  return (
    <span className={`inline-block ${flicker ? 'horror-title-glitch' : ''} ${className}`} aria-label={text}>
      {tokens.map((tok, idx) => {
        if (tok.trim() === '') {
          return (
            <span key={idx} aria-hidden="true">
              {tok}
            </span>
          );
        }
        const isGlitching = glitchIdx === idx;
        return (
          <span
            key={`${idx}-${tok}`}
            aria-hidden="true"
            className={isGlitching ? 'horror-letter-flicker' : 'horror-letter'}
            style={
              isGlitching
                ? undefined
                : { animationDelay: `${baseDelayMs + idx * effectiveStagger}ms` }
            }
          >
            {tok}
          </span>
        );
      })}
    </span>
  );
}

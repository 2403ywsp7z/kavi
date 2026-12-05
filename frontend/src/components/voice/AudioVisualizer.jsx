import React from 'react';
import { VOICE_STATES } from '../../services/kaviAdapter';
import { cn } from '../ui/Primitives';

const BARS = [
  { delay: '0ms', duration: '760ms', base: 0.45 },
  { delay: '120ms', duration: '640ms', base: 0.75 },
  { delay: '220ms', duration: '820ms', base: 1.0 },
  { delay: '80ms', duration: '700ms', base: 0.65 },
  { delay: '180ms', duration: '620ms', base: 0.9 },
  { delay: '260ms', duration: '780ms', base: 0.55 },
  { delay: '140ms', duration: '690ms', base: 0.8 },
  { delay: '60ms', duration: '740ms', base: 0.4 },
  { delay: '200ms', duration: '660ms', base: 0.7 },
];

export function AudioVisualizer({ state, muted = false, compact = false }) {
  const isListening = state === VOICE_STATES.LISTENING;
  const isSpeaking = state === VOICE_STATES.SPEAKING;
  const isThinking = state === VOICE_STATES.THINKING;
  const active = (isListening || isSpeaking) && !muted;

  return (
    <div
      className={cn(
        'flex items-center justify-center gap-1.5',
        compact ? 'h-5' : 'h-7'
      )}
      aria-hidden="true"
    >
      {BARS.map((bar, idx) => (
        <span
          key={idx}
          className={cn(
            'kavi-wave-bar w-[3px] rounded-full transition-all duration-300',
            active
              ? isSpeaking
                ? 'bg-[#FF7A2E]'
                : 'bg-[#E8602C]'
              : isThinking
                ? 'bg-[#E8602C]/45'
                : 'bg-[#2E2E2E]'
          )}
          style={{
            height: compact ? `${Math.round(bar.base * 18)}px` : `${Math.round(bar.base * 26)}px`,
            transformOrigin: 'center',
            animation: active
              ? `kaviWaveBar ${bar.duration} ease-in-out ${bar.delay} infinite`
              : undefined,
            transform: active ? undefined : 'scaleY(0.32)',
          }}
        />
      ))}
    </div>
  );
}

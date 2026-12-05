import React from 'react';
import { Mic, MicOff } from 'lucide-react';
import { VOICE_STATES, VOICE_STATE_META } from '../../services/kaviAdapter';
import { cn } from '../ui/Primitives';
import { AudioVisualizer } from './AudioVisualizer';

/**
 * Custom multi-ring animated AI voice orb for KAVI.
 * Supports IDLE, LISTENING, THINKING, and SPEAKING visual states
 * and honors prefers-reduced-motion via CSS rules.
 */
export function KaviOrb({
  state = VOICE_STATES.IDLE,
  size = 'stage',
  micEnabled = true,
  speakerMuted = false,
  showLabel = true,
  onClick,
}) {
  const meta = VOICE_STATE_META[state] || VOICE_STATE_META.IDLE;
  const isIdle = state === VOICE_STATES.IDLE;
  const isListening = state === VOICE_STATES.LISTENING;
  const isThinking = state === VOICE_STATES.THINKING;
  const isSpeaking = state === VOICE_STATES.SPEAKING;

  const containerSize =
    size === 'hero'
      ? 'h-52 w-52 sm:h-60 sm:w-60'
      : 'h-56 w-56 sm:h-68 sm:w-68 md:h-72 md:w-72';

  const coreSize =
    size === 'hero'
      ? 'h-24 w-24 sm:h-28 sm:w-28'
      : 'h-28 w-28 sm:h-32 sm:w-32';

  return (
    <div className="flex flex-col items-center justify-center select-none">
      <div
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onClick={onClick}
        onKeyDown={
          onClick
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onClick();
                }
              }
            : undefined
        }
        aria-label={onClick ? `Kavi voice orb — ${meta.statusText}` : undefined}
        className={cn(
          'relative flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8602C]/60',
          containerSize,
          onClick && 'cursor-pointer group'
        )}
      >
        {/* Ambient radial glow layer */}
        <div
          aria-hidden="true"
          className={cn(
            'absolute inset-4 rounded-full transition-all duration-700 blur-2xl pointer-events-none',
            isIdle && 'bg-[#E8602C]/14 opacity-80',
            isListening && 'bg-[#FF7A2E]/24 opacity-95 scale-105',
            isThinking && 'bg-[#E8602C]/20 opacity-90',
            isSpeaking && 'bg-[#FF7A2E]/30 opacity-100 scale-110'
          )}
        />

        {/* Expanding concentric audio rings for LISTENING & SPEAKING */}
        {(isListening || isSpeaking) && (
          <>
            <span
              aria-hidden="true"
              className="animate-kavi-ring absolute inset-5 rounded-full border border-[#E8602C]/45 pointer-events-none"
            />
            <span
              aria-hidden="true"
              className="animate-kavi-ring-delayed absolute inset-5 rounded-full border border-[#FF7A2E]/30 pointer-events-none"
            />
          </>
        )}

        {/* Outer architectural ring */}
        <div
          aria-hidden="true"
          className={cn(
            'absolute inset-3 rounded-full border transition-all duration-500',
            isListening || isSpeaking
              ? 'border-[#E8602C]/35'
              : 'border-[#262626] group-hover:border-[#363636]'
          )}
        />

        {/* Rotating SVG precision rings (subtle in all states, prominent in THINKING) */}
        <svg
          viewBox="0 0 240 240"
          aria-hidden="true"
          className={cn(
            'absolute inset-4 h-[calc(100%-2rem)] w-[calc(100%-2rem)] pointer-events-none transition-opacity duration-500',
            isThinking ? 'opacity-95 animate-kavi-orbit' : 'opacity-45'
          )}
        >
          <circle
            cx="120"
            cy="120"
            r="108"
            fill="none"
            stroke="#E8602C"
            strokeOpacity={isThinking ? '0.65' : '0.28'}
            strokeWidth="1.25"
            strokeDasharray={isThinking ? '42 22 14 22' : '4 10'}
            strokeLinecap="round"
          />
        </svg>

        <svg
          viewBox="0 0 240 240"
          aria-hidden="true"
          className={cn(
            'absolute inset-8 h-[calc(100%-4rem)] w-[calc(100%-4rem)] pointer-events-none transition-opacity duration-500',
            isThinking ? 'opacity-85 animate-kavi-orbit-reverse' : 'opacity-40'
          )}
        >
          <circle
            cx="120"
            cy="120"
            r="96"
            fill="none"
            stroke="#FF7A2E"
            strokeOpacity={isThinking ? '0.55' : '0.22'}
            strokeWidth="1"
            strokeDasharray={isThinking ? '28 34' : '18 14'}
            strokeLinecap="round"
          />
        </svg>

        {/* Mid-depth translucent bezel ring */}
        <div
          aria-hidden="true"
          className={cn(
            'absolute inset-11 sm:inset-12 rounded-full border bg-[#121212]/70 backdrop-blur-md transition-all duration-500',
            isSpeaking
              ? 'border-[#FF7A2E]/50 shadow-[0_0_32px_-8px_rgba(255,122,46,0.45)]'
              : isListening
                ? 'border-[#E8602C]/45'
                : 'border-[#262626]'
          )}
        />

        {/* Core Sphere */}
        <div
          className={cn(
            'relative z-10 flex items-center justify-center rounded-full border transition-all duration-500 overflow-hidden',
            coreSize,
            isIdle && 'animate-kavi-breathe border-[#E8602C]/40',
            isListening && 'border-[#FF7A2E]/65 scale-[1.03]',
            isThinking && 'border-[#E8602C]/55',
            isSpeaking && 'animate-kavi-speak border-[#FF7A2E]/80'
          )}
          style={{
            background:
              'radial-gradient(circle at 35% 30%, rgba(255, 148, 82, 0.92) 0%, rgba(232, 96, 44, 0.85) 38%, rgba(62, 24, 12, 0.94) 76%, rgba(18, 18, 18, 0.98) 100%)',
            boxShadow: isSpeaking
              ? 'inset 0 0 26px rgba(255, 170, 110, 0.45), 0 0 44px -6px rgba(255, 122, 46, 0.55)'
              : 'inset 0 0 20px rgba(255, 140, 72, 0.25), 0 0 32px -10px rgba(232, 96, 44, 0.45)',
          }}
        >
          {/* Specular top highlight */}
          <div
            aria-hidden="true"
            className="absolute top-2 left-4 h-7 w-11 rounded-full bg-white/15 blur-md pointer-events-none"
          />

          {/* Center state cue */}
          <div className="relative z-10 flex flex-col items-center justify-center">
            {isListening ? (
              micEnabled ? (
                <Mic className="h-5 w-5 text-[#F2F2F2] drop-shadow" />
              ) : (
                <MicOff className="h-5 w-5 text-[#F2F2F2]/80" />
              )
            ) : (
              <span
                className={cn(
                  'h-2.5 w-2.5 rounded-full bg-[#F2F2F2] transition-transform duration-300',
                  isSpeaking && 'scale-125',
                  isThinking && 'opacity-80 scale-90'
                )}
              />
            )}
          </div>
        </div>
      </div>

      {/* Status text + live bar visualization */}
      {showLabel && (
        <div className="mt-2 flex flex-col items-center text-center space-y-2.5">
          <AudioVisualizer state={state} muted={speakerMuted && isSpeaking} compact />
          <div>
            <p className="font-display text-lg sm:text-xl text-[#F2F2F2] tracking-tight">
              {meta.statusText}
            </p>
            <p className="mt-0.5 text-xs text-[#9A9A9A]">{meta.description}</p>
          </div>
        </div>
      )}
    </div>
  );
}

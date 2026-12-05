import React from 'react';
import {
  AudioLines,
  Globe,
  Mic,
  RotateCcw,
  Shield,
  Sliders,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useKavi } from '../context/KaviContext';
import { SUPPORTED_LANGUAGES } from '../services/kaviAdapter';
import { Badge, Button, Card, Toggle, cn } from '../components/ui/Primitives';

export function SettingsPage() {
  const { settings, updateSetting, addToast } = useKavi();

  const handleSavePreferences = () => {
    addToast({
      title: 'Preferences saved',
      description: 'Your preferences are saved in this browser.',
      variant: 'success',
    });
  };

  const handleReset = () => {
    updateSetting('assistantTone', 'Balanced & Executive');
    updateSetting('responseConciseness', 'Concise');
    updateSetting('proactiveFollowUps', true);
    updateSetting('preferredLanguage', 'en');
    updateSetting('autoDetectCodeSwitching', true);
    updateSetting('voiceProfile', 'Kavi Warm Neutral');
    updateSetting('speakingRate', 1.0);
    updateSetting('naturalPauses', true);
    updateSetting('autoListenOnStart', true);
    updateSetting('vadSensitivity', 'Medium');
    updateSetting('autoScrollTranscript', true);
    updateSetting('autoSpeakerDiarization', true);
    updateSetting('summaryDepth', 'Structured Executive');
    updateSetting('extractDueDates', true);
    updateSetting('noiseSuppression', true);
    updateSetting('echoCancellation', true);
    updateSetting('retainTranscriptsLocally', false);
    updateSetting('anonymizeAnalytics', true);
    addToast({ title: 'Settings restored to defaults', variant: 'success' });
  };

  return (
    <div className="space-y-6 animate-kavi-page max-w-5xl">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl text-[#F2F2F2]">Settings</h2>
          <p className="mt-1 text-sm text-[#9A9A9A]">
            Configure assistant behavior, English/Hinglish language support, voice cadence, and
            privacy controls.
          </p>
        </div>
        <Button variant="secondary" onClick={() => { localStorage.removeItem('kavi-workspace-token'); window.location.reload(); }}>Lock Workspace</Button>

        <div className="flex items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={handleReset}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </Button>
          <Button variant="primary" size="sm" onClick={handleSavePreferences}>
            Save Preferences
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 1. Preferred Language */}
        <Card padding="p-5" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <Globe className="h-4 w-4 text-[#E8602C]" />
            <h3 className="text-sm font-medium text-[#F2F2F2]">Preferred Language</h3>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {SUPPORTED_LANGUAGES.map((lang) => {
              const active = settings.preferredLanguage === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => updateSetting('preferredLanguage', lang.id)}
                  className={cn(
                    'rounded-xl border p-3.5 text-left transition-colors',
                    active
                      ? 'border-[#E8602C] bg-[#E8602C]/10'
                      : 'border-[#262626] bg-[#151515] hover:border-[#363636]'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-[#F2F2F2]">{lang.label}</span>
                    <span className="text-[10px] font-mono text-[#9A9A9A]">{lang.code}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#9A9A9A]">{lang.nativeLabel}</p>
                </button>
              );
            })}
          </div>

          <Toggle
            label="Auto-detect code-switching"
            description="Adapt seamlessly when speakers alternate between English and Hinglish phrases."
            checked={settings.autoDetectCodeSwitching}
            onChange={(val) => updateSetting('autoDetectCodeSwitching', val)}
          />
        </Card>

        {/* 2. Assistant Preferences */}
        <Card padding="p-5" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-[#E8602C]" />
            <h3 className="text-sm font-medium text-[#F2F2F2]">Assistant Preferences</h3>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs text-[#9A9A9A] mb-1.5">Conversational Tone</label>
              <select
                value={settings.assistantTone}
                onChange={(e) => updateSetting('assistantTone', e.target.value)}
                className="h-9 w-full rounded-xl border border-[#262626] bg-[#0D0D0D] px-3 text-xs text-[#F2F2F2] focus:border-[#E8602C] focus:outline-none"
              >
                <option>Balanced & Executive</option>
                <option>Warm & Conversational</option>
                <option>Direct & Brief</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#9A9A9A] mb-1.5">Response Length</label>
              <select
                value={settings.responseConciseness}
                onChange={(e) => updateSetting('responseConciseness', e.target.value)}
                className="h-9 w-full rounded-xl border border-[#262626] bg-[#0D0D0D] px-3 text-xs text-[#F2F2F2] focus:border-[#E8602C] focus:outline-none"
              >
                <option>Concise</option>
                <option>Detailed</option>
                <option>Ultra-short Voice</option>
              </select>
            </div>
          </div>

          <Toggle
            label="Proactive follow-up prompts"
            description="Allow Kavi to suggest calendar confirmations or next steps after answers."
            checked={settings.proactiveFollowUps}
            onChange={(val) => updateSetting('proactiveFollowUps', val)}
          />
        </Card>

        {/* 3. Voice Preferences */}
        <Card padding="p-5" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <Volume2 className="h-4 w-4 text-[#E8602C]" />
            <h3 className="text-sm font-medium text-[#F2F2F2]">Voice Preferences</h3>
          </div>

          <div>
            <label className="block text-xs text-[#9A9A9A] mb-1.5">Voice Profile</label>
            <select
              value={settings.voiceProfile}
              onChange={(e) => updateSetting('voiceProfile', e.target.value)}
              className="h-9 w-full rounded-xl border border-[#262626] bg-[#0D0D0D] px-3 text-xs text-[#F2F2F2] focus:border-[#E8602C] focus:outline-none"
            >
              <option>Kavi Warm Neutral</option>
              <option>Kavi Studio Crisp</option>
              <option>Kavi Calm Narrator</option>
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[#9A9A9A]">Speaking Cadence</span>
              <span className="font-mono text-[#F2F2F2]">{settings.speakingRate.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.8"
              max="1.3"
              step="0.05"
              value={settings.speakingRate}
              onChange={(e) => updateSetting('speakingRate', parseFloat(e.target.value))}
              aria-label="Speaking cadence"
              className="w-full accent-[#E8602C] cursor-pointer"
            />
          </div>

          <Toggle
            label="Natural conversational pauses"
            description="Insert subtle phrasing pauses between multi-clause replies."
            checked={settings.naturalPauses}
            onChange={(val) => updateSetting('naturalPauses', val)}
          />
        </Card>

        {/* 4. Conversation Settings */}
        <Card padding="p-5" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <Sliders className="h-4 w-4 text-[#E8602C]" />
            <h3 className="text-sm font-medium text-[#F2F2F2]">Conversation Settings</h3>
          </div>

          <div>
            <label className="block text-xs text-[#9A9A9A] mb-1.5">
              Voice Activity Detection (VAD) Sensitivity
            </label>
            <select
              value={settings.vadSensitivity}
              onChange={(e) => updateSetting('vadSensitivity', e.target.value)}
              className="h-9 w-full rounded-xl border border-[#262626] bg-[#0D0D0D] px-3 text-xs text-[#F2F2F2] focus:border-[#E8602C] focus:outline-none"
            >
              <option>Low (Quiet Room)</option>
              <option>Medium</option>
              <option>High (Responsive)</option>
            </select>
          </div>

          <Toggle
            label="Auto-listen on session start"
            description="Transition orb immediately from Idle to Listening when starting a session."
            checked={settings.autoListenOnStart}
            onChange={(val) => updateSetting('autoListenOnStart', val)}
          />

          <Toggle
            label="Auto-scroll live transcript"
            description="Keep the newest spoken turn anchored in view."
            checked={settings.autoScrollTranscript}
            onChange={(val) => updateSetting('autoScrollTranscript', val)}
          />
        </Card>

        {/* 5. Meeting Preferences */}
        <Card padding="p-5" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <AudioLines className="h-4 w-4 text-[#E8602C]" />
            <h3 className="text-sm font-medium text-[#F2F2F2]">Meeting Preferences</h3>
          </div>

          <div>
            <label className="block text-xs text-[#9A9A9A] mb-1.5">Summary Structure</label>
            <select
              value={settings.summaryDepth}
              onChange={(e) => updateSetting('summaryDepth', e.target.value)}
              className="h-9 w-full rounded-xl border border-[#262626] bg-[#0D0D0D] px-3 text-xs text-[#F2F2F2] focus:border-[#E8602C] focus:outline-none"
            >
              <option>Structured Executive</option>
              <option>Detailed Technical</option>
              <option>Decisions & Actions Only</option>
            </select>
          </div>

          <Toggle
            label="Automatic speaker labeling"
            description="Distinguish participants in Meeting Intelligence transcripts."
            checked={settings.autoSpeakerDiarization}
            onChange={(val) => updateSetting('autoSpeakerDiarization', val)}
          />

          <Toggle
            label="Extract owners & due dates"
            description="Highlight accountable owners and mentioned deadlines in action items."
            checked={settings.extractDueDates}
            onChange={(val) => updateSetting('extractDueDates', val)}
          />
        </Card>

        {/* 6. Audio Settings */}
        <Card padding="p-5" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <Mic className="h-4 w-4 text-[#E8602C]" />
            <h3 className="text-sm font-medium text-[#F2F2F2]">Audio Settings</h3>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs text-[#9A9A9A] mb-1.5">Input Microphone</label>
              <select
                value={settings.inputDevice}
                onChange={(e) => updateSetting('inputDevice', e.target.value)}
                className="h-9 w-full rounded-xl border border-[#262626] bg-[#0D0D0D] px-3 text-xs text-[#F2F2F2] focus:border-[#E8602C] focus:outline-none"
              >
              <option>System Default Microphone</option>
                <option>Communications Headset (Placeholder)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9A9A9A] mb-1.5">Output Speaker</label>
              <select
                value={settings.outputDevice}
                onChange={(e) => updateSetting('outputDevice', e.target.value)}
                className="h-9 w-full rounded-xl border border-[#262626] bg-[#0D0D0D] px-3 text-xs text-[#F2F2F2] focus:border-[#E8602C] focus:outline-none"
              >
                <option>System Default Speaker</option>
                <option>Headphones Output (Placeholder)</option>
              </select>
            </div>
          </div>

          <Toggle
            label="Noise suppression"
            description="Filter ambient room noise before speech-to-text streaming."
            checked={settings.noiseSuppression}
            onChange={(val) => updateSetting('noiseSuppression', val)}
          />

          <Toggle
            label="Echo cancellation"
            description="Prevent Kavi’s voice output from triggering microphone intake."
            checked={settings.echoCancellation}
            onChange={(val) => updateSetting('echoCancellation', val)}
          />
        </Card>
      </div>

      {/* 7. Privacy Information */}
      <Card padding="p-5" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Shield className="h-4 w-4 text-[#8FE3B0]" />
            <h3 className="text-sm font-medium text-[#F2F2F2]">Privacy & Data Transparency</h3>
          </div>
          <Badge variant="neutral">Capture starts on request</Badge>
        </div>

        <p className="text-xs leading-relaxed text-[#9A9A9A]">
          Kavi only captures microphone or selected-tab audio after you start a voice or meeting session. Meeting transcripts are saved when you stop meeting capture. Tell participants before recording.
        </p>

        <div className="grid grid-cols-1 gap-4 pt-2 md:grid-cols-2">
          <Toggle
            label="Keep transcripts on this device"
            description="Controls whether meeting transcripts are additionally kept in this browser."
            checked={settings.retainTranscriptsLocally}
            onChange={(val) => updateSetting('retainTranscriptsLocally', val)}
          />
          <Toggle
            label="Anonymize telemetry identifiers"
            description="Strip personal identifiers from latency and token analytics logs."
            checked={settings.anonymizeAnalytics}
            onChange={(val) => updateSetting('anonymizeAnalytics', val)}
          />
        </div>
      </Card>
    </div>
  );
}

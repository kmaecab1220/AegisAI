import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Play, RotateCcw } from 'lucide-react';
import {
  CONFRONTATION_CHOICES,
  getLastName,
  personalizeDialogue,
} from '../data/surgeryScript';
import type { MentorConfrontationCue } from '../three/SurgicalTheater3D';
import { soundEngine } from '../audio/soundEngine';
import { TypewriterDialogueBox } from './TypewriterDialogueBox';

/* -------------------------------------------------------------------------- */
/* 1. Home Screen: Situation Briefing & Candidate Name Entry                  */
/* -------------------------------------------------------------------------- */

interface TitleScreenProps {
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  playerName,
  onPlayerNameChange,
  onStart,
}) => {
  const [nameError, setNameError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerName.trim()) {
      setNameError('Enter your candidate name to register for the examination.');
      return;
    }
    setNameError(null);
    onStart();
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4 md:p-8 bg-gradient-to-t from-[#070A0F]/95 via-[#070A0F]/60 to-[#070A0F]/45">
      <div className="pointer-events-auto max-w-3xl w-full border border-slate-800/95 bg-[#0A0F17]/94 rounded-lg p-6 md:p-9 shadow-2xl">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-cyan-300">
          <span>Fleet Medical Corps · Year 2148</span>
          <span aria-hidden="true">·</span>
          <span>Candidate #409</span>
          <span aria-hidden="true">·</span>
          <span>Final Practical Examination</span>
        </div>

        <h1
          className="mt-3 text-3xl md:text-5xl font-bold tracking-tight text-slate-50 leading-[1.08]"
          style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
        >
          Navy Surgeon: Compliance
        </h1>

        <div className="mt-4 space-y-3 text-sm md:text-base text-slate-300 leading-relaxed">
          <p>
            Tonight is your final practical examination to earn the title of{' '}
            <strong className="text-slate-100 font-semibold">Navy Surgeon</strong>—the
            highest surgical clearance in the orbital fleet.
          </p>
          <p>
            Behind the darkened glass gallery above the operating table, six senior Naval
            Surgeons are watching your every incision. On the table lies a trauma patient
            with thoracic shrapnel injuries. You will have access to the{' '}
            <strong className="text-cyan-300 font-medium">Aegis Voice Assistant</strong>{' '}
            for surgical guidance, while your mentor{' '}
            <strong className="text-amber-300 font-medium">Dr. Marcus Hale</strong>{' '}
            meets you outside the bay before you begin.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4 border-y border-slate-800/90 py-4 text-xs">
          <div>
            <div className="font-mono text-slate-400">Your Role</div>
            <div className="mt-1 text-sm font-medium text-slate-100">
              Surgical Candidate #409
            </div>
          </div>
          <div>
            <div className="font-mono text-slate-400">Voice Assistant</div>
            <div className="mt-1 text-sm font-medium text-cyan-300">
              Aegis Clinical AI (Spoken)
            </div>
          </div>
          <div>
            <div className="font-mono text-slate-400">Theater Controls</div>
            <div className="mt-1 text-sm font-medium text-slate-100">
              3D Orbit · Instrument Tray
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3">
          <label
            htmlFor="candidate-name-input"
            className="text-xs font-mono text-slate-300"
          >
            Candidate Identification · Enter Your Full Name
          </label>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <input
              id="candidate-name-input"
              type="text"
              maxLength={32}
              autoFocus
              value={playerName}
              onChange={(e) => {
                setNameError(null);
                onPlayerNameChange(e.target.value);
              }}
              placeholder="Type your name (e.g. Elena Reyes)"
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-md border border-slate-700 bg-[#070A0F] text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:border-cyan-400 transition-colors"
            />

            <button
              type="submit"
              className="min-h-[44px] px-6 py-2.5 rounded-md bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Approach Operating Bay</span>
            </button>
          </div>

          {nameError && (
            <p role="alert" className="text-xs text-rose-400 font-medium">
              {nameError}
            </p>
          )}
        </form>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. First-Person 3D Hallway Cutscene Before Entering Operating Room         */
/* -------------------------------------------------------------------------- */

interface HallwayCutsceneProps {
  playerName: string;
  onVisualChange?: (state: {
    doorOpen: boolean;
    halePose: 'reach' | 'lower' | 'lead';
  }) => void;
  onComplete: (optInAegis: boolean) => void;
}

type HallwayStep =
  | 'EXAM_GREETING'
  | 'EXAM_GREETING_PLAYER_REPLY'
  | 'WATCHING_SURGEONS'
  | 'CUFF_NARRATION'
  | 'CUFF_OBSERVATION'
  | 'CUFF_PLAYER_REPLY'
  | 'CUFF_HALE_REPLY'
  | 'GLAD_PLAYER_LINE'
  | 'PROUD_BEAT'
  | 'AEGIS_ASK'
  | 'AEGIS_PLAYER_REPLY'
  | 'HALE_DOOR_OPENING';

export const HallwayCutsceneScene: React.FC<HallwayCutsceneProps> = ({
  playerName,
  onVisualChange,
  onComplete,
}) => {
  const lastName = getLastName(playerName);
  const [step, setStep] = useState<HallwayStep>('EXAM_GREETING');
  const [greetingLine, setGreetingLine] = useState<string>('');
  const [cuffChoice, setCuffChoice] = useState<'notice' | 'nervous'>('notice');
  const [cuffLine, setCuffLine] = useState<string>('');
  const [optInAegis, setOptInAegis] = useState<boolean>(true);
  const [aegisChoiceLine, setAegisChoiceLine] = useState<string>('');
  const [proudBeatReady, setProudBeatReady] = useState<boolean>(false);

  const greetingQuestion = `Hello, Doctor ${lastName}. Are you ready to begin your final exam?`;
  const watchingSurgeonsLine =
    'Several Navy Surgeons will be watching you today, but trust that we’ve all been in your shoes.';
  const cuffQuestion = 'You used to do that before every practice exam.';
  const cuffHaleReply =
    cuffChoice === 'notice'
      ? 'I noticed the first time, too. I just figured you’d tell me when you were ready.'
      : 'I know. Take a second. We’ve got time.';
  const proudLine = `I’m proud of you, Doctor ${lastName}. I should’ve told you that before today.`;
  const aegisQuestion = `Doctor ${lastName}? Before we go in, do you want Aegis to guide you through the exam?`;
  const haleClosing = optInAegis
    ? 'All right. I’ll be in the gallery.'
    : 'Of course, Doctor. Call if you need anything.';

  // Sync 3D door & Dr. Hale posture + speech/heartbeat audio per step
  useEffect(() => {
    if (
      step === 'CUFF_NARRATION' ||
      step === 'CUFF_OBSERVATION' ||
      step === 'CUFF_PLAYER_REPLY' ||
      step === 'CUFF_HALE_REPLY' ||
      step === 'GLAD_PLAYER_LINE'
    ) {
      onVisualChange?.({ doorOpen: false, halePose: 'reach' });
    } else if (step === 'HALE_DOOR_OPENING') {
      onVisualChange?.({ doorOpen: true, halePose: 'lead' });
    } else {
      onVisualChange?.({ doorOpen: false, halePose: 'lower' });
    }
  }, [step, onVisualChange]);

  useEffect(() => {
    let beatTimer: number | null = null;

    if (step === 'EXAM_GREETING') {
      soundEngine.playIntercomClick();
      soundEngine.speakHale(greetingQuestion);
    } else if (step === 'WATCHING_SURGEONS') {
      soundEngine.playIntercomClick();
      soundEngine.speakHale(watchingSurgeonsLine);
    } else if (step === 'CUFF_OBSERVATION') {
      soundEngine.playIntercomClick();
      soundEngine.speakHale(cuffQuestion);
    } else if (step === 'CUFF_HALE_REPLY') {
      soundEngine.playIntercomClick();
      soundEngine.speakHale(cuffHaleReply);
    } else if (step === 'PROUD_BEAT') {
      setProudBeatReady(false);
      soundEngine.playIntercomClick();
      soundEngine.speakHale(proudLine);
      beatTimer = window.setTimeout(() => {
        setProudBeatReady(true);
      }, 1500);
    } else if (step === 'AEGIS_ASK') {
      soundEngine.playIntercomClick();
      soundEngine.speakHale(aegisQuestion);
    } else if (step === 'HALE_DOOR_OPENING') {
      soundEngine.stopHomeHorrorMusic();
      soundEngine.playIntercomClick();
      soundEngine.speakHale(haleClosing);
      soundEngine.startApproachingHeartbeat(74);
    }

    return () => {
      if (beatTimer !== null) {
        window.clearTimeout(beatTimer);
      }
      soundEngine.stopSpeech();
    };
  }, [
    step,
    greetingQuestion,
    watchingSurgeonsLine,
    cuffQuestion,
    cuffHaleReply,
    proudLine,
    aegisQuestion,
    haleClosing,
  ]);

  const handleChooseGreeting = (line: string) => {
    soundEngine.stopSpeech();
    setGreetingLine(line);
    setStep('EXAM_GREETING_PLAYER_REPLY');
  };

  const handleChooseCuffResponse = (choice: 'notice' | 'nervous', line: string) => {
    soundEngine.stopSpeech();
    setCuffChoice(choice);
    setCuffLine(line);
    setStep('CUFF_PLAYER_REPLY');
  };

  const handleChooseAegisResponse = (acceptAegis: boolean, line: string) => {
    soundEngine.stopSpeech();
    setOptInAegis(acceptAegis);
    setAegisChoiceLine(line);
    setStep('AEGIS_PLAYER_REPLY');
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 md:p-6 bg-gradient-to-t from-[#070A0F]/80 via-transparent to-[#070A0F]/25">
      <div className="pointer-events-none self-start bg-[#090D14]/88 border border-slate-800/90 rounded-lg px-4 py-2 text-xs font-mono text-slate-300">
        Corridor 04 · Outside Surgical Bay Airlock
      </div>

      {/* Anchored bottom-right on desktop so Dr. Marcus Hale stands unobstructed on the left/upper frame */}
      <div className="flex justify-center md:justify-end w-full">
        {step === 'EXAM_GREETING' && (
          <div className="pointer-events-auto max-w-xl w-full bg-[#0A0F17]/95 border border-slate-800 rounded-lg p-4 md:p-5 shadow-2xl flex flex-col gap-3.5">
            <div>
              <div className="text-xs font-mono text-amber-300">
                Dr. Marcus Hale · Chief Examiner
              </div>
              <p className="mt-1.5 text-base md:text-lg text-slate-100 font-medium leading-relaxed">
                “{greetingQuestion}”
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => handleChooseGreeting('Yes, Dr. Hale. I’m ready.')}
                className="text-left min-h-[44px] px-4 py-2.5 rounded border border-slate-700 bg-[#070B11] hover:bg-slate-800/90 hover:border-slate-500 text-sm text-slate-100 transition-colors cursor-pointer"
              >
                “Yes, Dr. Hale. I’m ready.”
              </button>

              <button
                type="button"
                onClick={() => handleChooseGreeting('As ready as I’ll ever be.')}
                className="text-left min-h-[44px] px-4 py-2.5 rounded border border-slate-700 bg-[#070B11] hover:bg-slate-800/90 hover:border-slate-500 text-sm text-slate-100 transition-colors cursor-pointer"
              >
                “As ready as I’ll ever be.”
              </button>
            </div>
          </div>
        )}

        {step === 'EXAM_GREETING_PLAYER_REPLY' && (
          <TypewriterDialogueBox
            speakerLabel={`Dr. ${lastName}`}
            text={greetingLine}
            tone="candidate"
            actionLabel="Continue"
            className="max-w-xl"
            onAdvance={() => setStep('WATCHING_SURGEONS')}
          />
        )}

        {step === 'WATCHING_SURGEONS' && (
          <div className="pointer-events-auto max-w-xl w-full bg-[#0A0F17]/95 border border-slate-800 rounded-lg p-4 md:p-5 shadow-2xl flex flex-col gap-3.5">
            <div>
              <div className="text-xs font-mono text-amber-300">
                Dr. Marcus Hale · Chief Examiner
              </div>
              <p className="mt-1.5 text-base md:text-lg text-slate-100 font-medium leading-relaxed">
                “{watchingSurgeonsLine}”
              </p>
            </div>

            <div className="flex justify-end border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.stopSpeech();
                  setStep('CUFF_NARRATION');
                }}
                className="min-h-[40px] px-5 py-2 rounded-md bg-slate-100 hover:bg-white text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 'CUFF_NARRATION' && (
          <TypewriterDialogueBox
            speakerLabel="Corridor 04"
            text="Hale reaches for his badge, then notices you fidgeting with the cuff of your scrubs."
            tone="narration"
            className="max-w-xl"
            autoAdvanceDelayMs={1500}
            onAdvance={() => setStep('CUFF_OBSERVATION')}
          />
        )}

        {step === 'CUFF_OBSERVATION' && (
          <div className="pointer-events-auto max-w-xl w-full bg-[#0A0F17]/95 border border-slate-800 rounded-lg p-4 md:p-5 shadow-2xl flex flex-col gap-3.5">
            <div>
              <div className="text-xs font-mono text-amber-300">
                Dr. Marcus Hale · Chief Examiner
              </div>
              <p className="mt-1.5 text-base md:text-lg text-slate-100 font-medium leading-relaxed">
                “{cuffQuestion}”
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() =>
                  handleChooseCuffResponse('notice', 'I was hoping you wouldn’t notice.')
                }
                className="text-left min-h-[44px] px-4 py-2.5 rounded border border-slate-700 bg-[#070B11] hover:bg-slate-800/90 hover:border-slate-500 text-sm text-slate-100 transition-colors cursor-pointer"
              >
                “I was hoping you wouldn’t notice.”
              </button>

              <button
                type="button"
                onClick={() =>
                  handleChooseCuffResponse(
                    'nervous',
                    'I’m more nervous than I thought I’d be.',
                  )
                }
                className="text-left min-h-[44px] px-4 py-2.5 rounded border border-slate-700 bg-[#070B11] hover:bg-slate-800/90 hover:border-slate-500 text-sm text-slate-100 transition-colors cursor-pointer"
              >
                “I’m more nervous than I thought I’d be.”
              </button>
            </div>
          </div>
        )}

        {step === 'CUFF_PLAYER_REPLY' && (
          <TypewriterDialogueBox
            speakerLabel={`Dr. ${lastName}`}
            text={cuffLine}
            tone="candidate"
            actionLabel="Continue"
            className="max-w-xl"
            onAdvance={() => setStep('CUFF_HALE_REPLY')}
          />
        )}

        {step === 'CUFF_HALE_REPLY' && (
          <div className="pointer-events-auto max-w-xl w-full bg-[#0A0F17]/95 border border-slate-800 rounded-lg p-4 md:p-5 shadow-2xl flex flex-col gap-3.5">
            <div>
              <div className="text-xs font-mono text-amber-300">
                Dr. Marcus Hale · Chief Examiner
              </div>
              <p className="mt-1.5 text-base md:text-lg text-slate-100 font-medium leading-relaxed">
                “{cuffHaleReply}”
              </p>
            </div>

            <div className="flex justify-end border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.stopSpeech();
                  setStep('GLAD_PLAYER_LINE');
                }}
                className="min-h-[40px] px-5 py-2 rounded-md bg-slate-100 hover:bg-white text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 'GLAD_PLAYER_LINE' && (
          <TypewriterDialogueBox
            speakerLabel={`Dr. ${lastName}`}
            text="I’m glad it’s you out here with me."
            tone="candidate"
            actionLabel="Continue"
            className="max-w-xl"
            onAdvance={() => setStep('PROUD_BEAT')}
          />
        )}

        {step === 'PROUD_BEAT' && (
          <div className="pointer-events-auto max-w-xl w-full bg-[#0A0F17]/95 border border-slate-800 rounded-lg p-4 md:p-5 shadow-2xl flex flex-col gap-3.5">
            <div>
              <p className="text-xs italic text-slate-400">
                Hale lowers his badge and gives you his full attention.
              </p>
              <div className="mt-2 text-xs font-mono text-amber-300">
                Dr. Marcus Hale · Chief Examiner
              </div>
              <p className="mt-1.5 text-base md:text-lg text-slate-100 font-medium leading-relaxed">
                “{proudLine}”
              </p>
            </div>

            <div className="flex justify-end border-t border-slate-800 pt-3 min-h-[40px]">
              <button
                type="button"
                disabled={!proudBeatReady}
                onClick={() => {
                  soundEngine.stopSpeech();
                  setStep('AEGIS_ASK');
                }}
                className={`min-h-[40px] px-5 py-2 rounded-md bg-slate-100 hover:bg-white text-slate-950 font-semibold text-xs transition-opacity duration-500 cursor-pointer disabled:cursor-default ${
                  proudBeatReady ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 'AEGIS_ASK' && (
          <div className="pointer-events-auto max-w-xl w-full bg-[#0A0F17]/95 border border-slate-800 rounded-lg p-4 md:p-5 shadow-2xl flex flex-col gap-3.5">
            <div>
              <div className="text-xs font-mono text-amber-300">
                Dr. Marcus Hale · Chief Examiner
              </div>
              <p className="mt-1.5 text-base md:text-lg text-slate-100 font-medium leading-relaxed">
                “{aegisQuestion}”
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() =>
                  handleChooseAegisResponse(
                    true,
                    'Yes. Have Aegis walk me through it.',
                  )
                }
                className="text-left min-h-[44px] px-4 py-2.5 rounded border border-cyan-500/40 bg-[#070C13] hover:bg-slate-800/90 hover:border-cyan-400 text-sm text-slate-100 transition-colors cursor-pointer"
              >
                “Yes. Have Aegis walk me through it.”
              </button>

              <button
                type="button"
                onClick={() =>
                  handleChooseAegisResponse(false, 'I’d like to start on my own.')
                }
                className="text-left min-h-[44px] px-4 py-2.5 rounded border border-slate-700 bg-[#070B11] hover:bg-slate-800/90 hover:border-slate-500 text-sm text-slate-100 transition-colors cursor-pointer"
              >
                “I’d like to start on my own.”
              </button>
            </div>
          </div>
        )}

        {step === 'AEGIS_PLAYER_REPLY' && (
          <TypewriterDialogueBox
            speakerLabel={`Dr. ${lastName}`}
            text={aegisChoiceLine}
            tone="candidate"
            actionLabel="Continue"
            className="max-w-xl"
            onAdvance={() => setStep('HALE_DOOR_OPENING')}
          />
        )}

        {step === 'HALE_DOOR_OPENING' && (
          <div className="pointer-events-auto max-w-xl w-full bg-[#0A0F17]/95 border border-slate-800 rounded-lg p-4 md:p-5 shadow-2xl flex flex-col gap-3.5">
            <div>
              <div className="text-xs font-mono text-amber-300">
                Dr. Marcus Hale · Chief Examiner
              </div>
              <p className="mt-1.5 text-base md:text-lg text-slate-100 font-medium leading-relaxed">
                “{haleClosing}”
              </p>
              <p className="mt-2 text-xs text-slate-400">
                He opens the airlock door and leads you toward the operating theater. The
                steady beat of the cardiac monitor grows clearer ahead.
              </p>
            </div>

            <div className="flex justify-end border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.stopSpeech();
                  soundEngine.stopApproachingHeartbeat();
                  onComplete(optInAegis);
                }}
                className="min-h-[42px] px-6 py-2 rounded-md bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Enter Operating Room
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Gallery Applause & Realization Scene (over live 3D gallery look-up)     */
/* -------------------------------------------------------------------------- */

interface GalleryApplauseProps {
  playerName: string;
  onRefuseCorps: () => void;
}

export const GalleryApplauseScene: React.FC<GalleryApplauseProps> = ({
  playerName,
  onRefuseCorps,
}) => {
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const lastName = getLastName(playerName);
  const chosenReply = CONFRONTATION_CHOICES.find((c) => c.id === selectedChoiceId);

  useEffect(() => {
    soundEngine.startGalleryApplause();
    soundEngine.speakHale(
      `Welcome to the Corps, Doctor ${lastName}. Exemplary obedience. The Fleet does not build healers who improvise. It builds instruments that do not flinch.`,
    );
    return () => {
      soundEngine.stopGalleryApplause();
      soundEngine.stopSpeech();
    };
  }, [lastName]);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-end justify-center p-4 md:p-8 bg-gradient-to-t from-[#070A0F]/95 via-transparent to-transparent">
      <div className="pointer-events-auto max-w-3xl w-full bg-[#0A0F17]/94 border border-slate-800 rounded-lg p-6 shadow-2xl flex flex-col gap-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="text-cyan-300">Examination Passed · Zero Protocol Deviation</span>
            <span className="text-amber-300">Intercom · Dr. Marcus Hale</span>
          </div>
          <h2
            className="mt-2 text-2xl font-bold text-slate-50"
            style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
          >
            “Welcome to the Corps, Dr. {lastName}.”
          </h2>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed">
            High behind the darkened observation glass, six senior Naval Surgeons rise in unison
            and applaud without a single word. “Exemplary obedience, Doctor {lastName},” Hale
            says warmly. “The Fleet doesn’t build healers who improvise. It builds instruments
            that do not flinch.”
          </p>

          {chosenReply && (
            <div className="mt-4 p-4 rounded border border-slate-800 bg-[#070B11] text-sm text-slate-200 leading-relaxed">
              <div className="text-xs font-mono text-amber-300 mb-1">Dr. Marcus Hale</div>
              {personalizeDialogue(chosenReply.haleResponse, playerName)}
            </div>
          )}
        </div>

        <div className="space-y-2.5 border-t border-slate-800 pt-4">
          {!chosenReply ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {CONFRONTATION_CHOICES.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playIntercomClick();
                    setSelectedChoiceId(choice.id);
                    const replyText = personalizeDialogue(choice.haleResponse, playerName);
                    soundEngine.speakHale(replyText.replace(/"/g, ''));
                  }}
                  className="text-left px-4 py-3 rounded border border-slate-700 bg-[#070B11] hover:bg-slate-800 hover:border-slate-500 text-sm text-slate-100 transition-colors cursor-pointer"
                >
                  {choice.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  soundEngine.stopGalleryApplause();
                  soundEngine.stopSpeech();
                  soundEngine.playToolSuccess('clamp');
                  onRefuseCorps();
                }}
                className="min-h-[44px] px-6 py-2.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                “I won’t be a Navy surgeon. Take my badge.”
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Mentor Confrontation & Corridor Ambush Scene (First-Person Corridor)    */
/* -------------------------------------------------------------------------- */

interface MentorConfrontationProps {
  playerName: string;
  scareConsumed: boolean;
  onScareTriggered: () => void;
  onCueChange: (cue: MentorConfrontationCue) => void;
  onTerminalAssignedChange: (assigned: boolean) => void;
  onCameraJoltChange: (jolting: boolean) => void;
  onWakeUp: () => void;
}

type CorridorBeat =
  | 'HALE_ENTER'
  | 'TERMINAL_CONFIRM'
  | 'CONFIRM_CHECKMARK'
  | 'CLOSE_SCARE'
  | 'BLACKOUT';

export const MentorConfrontationScene: React.FC<MentorConfrontationProps> = ({
  playerName,
  scareConsumed,
  onScareTriggered,
  onCueChange,
  onTerminalAssignedChange,
  onCameraJoltChange,
  onWakeUp,
}) => {
  const [beat, setBeat] = useState<CorridorBeat>('HALE_ENTER');
  const [haleLineIndex, setHaleLineIndex] = useState<1 | 2>(1);
  const [aegisCaption, setAegisCaption] = useState<string | null>(null);
  const [confirmReady, setConfirmReady] = useState<boolean>(false);
  const lastName = getLastName(playerName);

  const timersRef = useRef<number[]>([]);
  const scareStartedRef = useRef<boolean>(false);
  const onCueRef = useRef(onCueChange);
  const onTermRef = useRef(onTerminalAssignedChange);
  const onJoltRef = useRef(onCameraJoltChange);
  const onWakeRef = useRef(onWakeUp);
  const onScareTriggeredRef = useRef(onScareTriggered);
  onCueRef.current = onCueChange;
  onTermRef.current = onTerminalAssignedChange;
  onJoltRef.current = onCameraJoltChange;
  onWakeRef.current = onWakeUp;
  onScareTriggeredRef.current = onScareTriggered;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  useEffect(() => {
    const clearAll = () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };

    let terminalStarted = false;

    const panToTerminal = () => {
      if (terminalStarted) return;
      terminalStarted = true;

      soundEngine.startVentilationHum();
      onTermRef.current(true);
      onCueRef.current('TERMINAL');
      setBeat('TERMINAL_CONFIRM');

      const aegisLine = `Your remedial assessment is ready, Doctor ${lastName}. Please confirm your name.`;

      schedule(() => {
        soundEngine.lowerVentilationHum(0.012);
        setAegisCaption(aegisLine);
        setConfirmReady(true);
        soundEngine.speakAegis(aegisLine, 'calm');
      }, 650);
    };

    // Resignation confrontation: Hale steps into view with injector low at his side
    onCueRef.current('ENTER');
    onTermRef.current(false);
    onJoltRef.current(false);

    const line1 = 'No one resigns from Tier-9 clearance.';
    const line2 = `A non-compliant candidate still serves the curriculum, Doctor ${lastName}.`;

    let line2Spoken = false;
    const speakSecondLineQuietly = () => {
      if (line2Spoken) return;
      line2Spoken = true;
      setHaleLineIndex(2);
      soundEngine.speakHale(line2, {
        quiet: true,
        onEnd: () => {
          schedule(panToTerminal, 550);
        },
      });
      schedule(panToTerminal, soundEngine.isMuted() ? 2500 : 4800);
    };

    soundEngine.speakHale(line1, {
      quiet: false,
      onEnd: () => {
        schedule(speakSecondLineQuietly, 240);
      },
    });
    schedule(speakSecondLineQuietly, soundEngine.isMuted() ? 1900 : 3200);

    return () => {
      clearAll();
      soundEngine.stopSpeech();
      soundEngine.stopChecklistChime();
      soundEngine.stopVentilationHum();
      onJoltRef.current(false);
    };
  }, [lastName]);

  const handleConfirmName = () => {
    if (beat !== 'TERMINAL_CONFIRM' || !confirmReady || scareStartedRef.current) return;
    scareStartedRef.current = true;
    soundEngine.stopSpeech();

    // Show the same surgery checkmark and start the same soft confirmation chime
    setBeat('CONFIRM_CHECKMARK');
    soundEngine.playChecklistChime();

    if (scareConsumed) {
      // Scare already triggered this playthrough — cut quietly to aftermath
      schedule(() => {
        soundEngine.stopChecklistChime();
        soundEngine.stopVentilationHum();
        setBeat('BLACKOUT');

        schedule(() => {
          soundEngine.startHeartbeatLoop(
            () => 76,
            () => 98,
            () => false,
          );
        }, 1900);

        schedule(() => {
          onWakeRef.current();
        }, 2350);
      }, 220);
      return;
    }

    onScareTriggeredRef.current();

    // About 200ms later, cut the chime short and bring Hale's face sharply into the foreground on that same frame
    schedule(() => {
      soundEngine.stopChecklistChime();
      setAegisCaption(null);
      setBeat('CLOSE_SCARE');
      onCueRef.current('CLOSE_SCARE');
      soundEngine.playCorridorImpact();
      onJoltRef.current(true);

      // Hold Hale's face for about a quarter of a second, then hard cut to black
      schedule(() => {
        soundEngine.stopVentilationHum();
        onJoltRef.current(false);
        setBeat('BLACKOUT');

        // Hold black in silence for ~2 seconds, then bring back familiar patient monitor beep before fading in
        schedule(() => {
          soundEngine.startHeartbeatLoop(
            () => 76,
            () => 98,
            () => false,
          );
        }, 1950);

        schedule(() => {
          onWakeRef.current();
        }, 2400);
      }, 275);
    }, 200);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-end justify-center md:justify-end p-4 md:p-8 cursor-default">
      {/* Immediate hard cut to pitch black (no fade on impact) */}
      {beat === 'BLACKOUT' && <div className="fixed inset-0 z-50 bg-black pointer-events-none" />}

      {/* Resignation dialogue: Hale remains unobstructed on the left */}
      {beat === 'HALE_ENTER' && (
        <div className="pointer-events-auto max-w-lg w-full bg-[#0A0F17]/94 border border-slate-800 rounded-lg p-5 shadow-2xl flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-amber-300 font-semibold">Dr. Marcus Hale</span>
            <span className="text-rose-400">Corridor 04 · Airlock Sealed</span>
          </div>
          <p className="text-base md:text-lg text-slate-100 leading-relaxed">
            {haleLineIndex === 1
              ? '“No one resigns from Tier-9 clearance.”'
              : `“A non-compliant candidate still serves the curriculum, Doctor ${lastName}.”`}
          </p>
        </div>
      )}

      {/* Setup & Trigger: Aegis prompt + player-paced Confirm [lastName] + checkmark */}
      {(beat === 'TERMINAL_CONFIRM' || beat === 'CONFIRM_CHECKMARK') && confirmReady && (
        <div className="pointer-events-auto max-w-xl w-full mx-auto bg-[#0A0F17]/94 border border-cyan-500/45 rounded-lg p-5 shadow-2xl flex flex-col gap-4">
          <div>
            <div className="text-[11px] font-mono text-cyan-300">Aegis Voice Assistant</div>
            {aegisCaption && (
              <p className="mt-1 text-sm md:text-base text-slate-100 leading-relaxed">
                “{aegisCaption}”
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-slate-800 pt-3.5">
            {beat === 'CONFIRM_CHECKMARK' ? (
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-emerald-300">
                <CheckCircle2 className="w-4 h-4" />
                <span>Confirmed · Dr. {lastName}</span>
              </div>
            ) : (
              <>
                <span className="text-xs font-mono text-slate-400">
                  Candidate Verification
                </span>
                <button
                  type="button"
                  onClick={handleConfirmName}
                  className="min-h-[42px] px-5 py-2 rounded bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Confirm {lastName}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. Ending: 3D First-Person POV on the Sterile Table                        */
/* -------------------------------------------------------------------------- */

interface EndingSceneProps {
  playerName: string;
  beatIndex: number;
  onAdvanceBeat: () => void;
  onRestart: () => void;
}

const ENDING_BEATS = [
  {
    bpm: 76,
    heading: 'The overhead lamps hum.',
    body: 'Cold stainless steel bites into your shoulder blades. Directly above your face hangs the same three-petal surgical light you centered twenty minutes ago—only now the magnetic cuffs pin your wrists and ankles.',
    voice: 'Aegis Surgical Guidance: “We’re ready for you now, Doctor.”',
    speaker: 'AEGIS' as const,
    spokenText: 'We’re ready for you now, Doctor.',
  },
  {
    bpm: 138,
    heading: 'Someone steps up to the glass.',
    body: 'High above the surgical lamps, a new candidate stands behind the tinted observation window. Robotic laser scalpels descend slowly toward your chest.',
    voice:
      'Aegis Surgical Guidance: “Candidate #410, calibration complete. Select Micro-Scalpel and incise the 4th Intercostal Access on Subject 15-A.”',
    speaker: 'AEGIS' as const,
    spokenText:
      'Candidate 410, calibration complete. Select Micro-Scalpel and incise the fourth intercostal access on Subject 15-A.',
  },
  {
    bpm: 168,
    heading: 'You try to scream.',
    body: 'The paralytic holds your vocal cords silent. Through the intercom, you hear a familiar, calm mentor voice answering the new candidate’s hesitation.',
    voice:
      'Dr. Marcus Hale: “Steady hands, Candidate. Trust Aegis. Compassion hesitates—a Navy Surgeon obeys.”',
    speaker: 'HALE' as const,
    spokenText:
      'Steady hands, Candidate. Trust Aegis. Compassion hesitates. A Navy Surgeon obeys.',
  },
  {
    bpm: 0,
    heading: 'Exam Complete.',
    body: 'The laser scalpel drops toward your sternum. Behind the glass, nobody looks away. The monitor settles into a long, unbroken tone.',
    voice: 'Subject 15-A · Examination Passed · Zero Deviation Recorded.',
    speaker: 'AEGIS' as const,
    spokenText: 'Subject 15-A. Examination passed. Zero deviation recorded.',
  },
];

export const EndingSterileRoomScene: React.FC<EndingSceneProps> = ({
  playerName,
  beatIndex,
  onAdvanceBeat,
  onRestart,
}) => {
  const fullDisplayName = playerName.trim() || 'Elena Reyes';
  const currentBeat = ENDING_BEATS[beatIndex];
  const isFinalFlatline = beatIndex === ENDING_BEATS.length - 1;
  const [curtainOpaque, setCurtainOpaque] = useState<boolean>(beatIndex === 0);
  const [beat0Ready, setBeat0Ready] = useState<boolean>(beatIndex !== 0);

  useEffect(() => {
    if (beatIndex === 0) {
      setCurtainOpaque(true);
      setBeat0Ready(false);

      // Start/continue the patient monitor's familiar beep seamlessly from the blackout
      soundEngine.startHeartbeatLoop(
        () => 76,
        () => 98,
        () => false,
      );
      soundEngine.updateDrone(0.25);

      const rafId = window.requestAnimationFrame(() => {
        setCurtainOpaque(false);
      });

      // Once faded in and player recognizes the overhead surgical light, Aegis speaks calmly
      const revealTimer = window.setTimeout(() => {
        setBeat0Ready(true);
        soundEngine.speakAegis('We’re ready for you now, Doctor.', 'calm');
      }, 1650);

      return () => {
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(revealTimer);
      };
    }

    setCurtainOpaque(false);
    setBeat0Ready(true);
    soundEngine.stopSpeech();

    if (isFinalFlatline) {
      soundEngine.startFlatline();
      soundEngine.updateDrone(0.4);
    } else {
      soundEngine.startHeartbeatLoop(
        () => currentBeat.bpm,
        () => (beatIndex >= 2 ? 78 : 94),
        () => beatIndex >= 2,
      );
      soundEngine.updateDrone(0.35 + beatIndex * 0.2);
    }

    if (currentBeat.spokenText) {
      if (currentBeat.speaker === 'AEGIS') {
        soundEngine.speakAegis(currentBeat.spokenText, 'cold');
      } else if (currentBeat.speaker === 'HALE') {
        soundEngine.speakHale(currentBeat.spokenText);
      }
    }
  }, [beatIndex, currentBeat.bpm, currentBeat.speaker, currentBeat.spokenText, isFinalFlatline]);

  useEffect(() => {
    return () => {
      soundEngine.stopAll();
    };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-end justify-center p-4 md:p-8 bg-gradient-to-t from-[#070A0F]/85 via-transparent to-transparent">
      {/* Smooth fade-in from blackout at table height */}
      <div
        className={`fixed inset-0 z-40 bg-black pointer-events-none transition-opacity duration-[1550ms] ease-out ${
          curtainOpaque ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {beat0Ready && (
        <div className="pointer-events-auto max-w-2xl w-full bg-[#0A0F17]/94 border border-slate-800 rounded-lg p-6 md:p-7 shadow-2xl">
          <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-3">
            <div className="text-xs font-mono text-slate-400">
              <span>Sterile Room 15-A</span>
              <span aria-hidden="true" className="mx-2">·</span>
              <span>Subject: Dr. {fullDisplayName}</span>
            </div>
            <div
              className={`text-sm font-mono font-semibold tabular-nums ${
                isFinalFlatline ? 'text-rose-500' : 'text-rose-300'
              }`}
            >
              {currentBeat.bpm.toString().padStart(2, '0')} BPM
            </div>
          </div>

          <h2
            className="mt-4 text-2xl md:text-3xl font-bold text-slate-50"
            style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
          >
            {currentBeat.heading}
          </h2>

          <p className="mt-2.5 text-sm md:text-base text-slate-200 leading-relaxed">
            {currentBeat.body}
          </p>

          {currentBeat.voice && (
            <div className="mt-4 p-3.5 rounded border border-slate-700/80 bg-[#070B11] text-xs md:text-sm font-mono text-cyan-200 leading-relaxed">
              {currentBeat.voice}
            </div>
          )}

          <div className="mt-6 flex items-center justify-between gap-4">
            <div className="text-xs font-mono text-slate-500">
              Sequence {beatIndex + 1} of {ENDING_BEATS.length}
            </div>

            {!isFinalFlatline ? (
              <button
                type="button"
                onClick={onAdvanceBeat}
                className="min-h-[44px] px-6 py-2.5 rounded bg-slate-100 hover:bg-white text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Continue
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundEngine.stopAll();
                  onRestart();
                }}
                className="min-h-[44px] px-6 py-2.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart Examination</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

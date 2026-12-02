import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Lightbulb,
  Lock,
  MessageSquare,
  PauseCircle,
  Radio,
  RotateCcw,
  ScanLine,
  Stethoscope,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
import {
  EndingSterileRoomScene,
  GalleryApplauseScene,
  HallwayCutsceneScene,
  MentorConfrontationScene,
  TitleScreen,
} from './components/NarrativeScenes';
import { TypewriterDialogueBox } from './components/TypewriterDialogueBox';
import {
  CommsMessage,
  GamePhase,
  INSTRUMENTS,
  InstrumentId,
  SURGERY_STAGES,
  TargetNodeId,
  getLastName,
  personalizeDialogue,
} from './data/surgeryScript';
import {
  CameraPreset,
  MentorConfrontationCue,
  SurgicalTheater3D,
} from './three/SurgicalTheater3D';

function formatSimTime(secondsElapsed: number): string {
  const mins = Math.floor(secondsElapsed / 60)
    .toString()
    .padStart(2, '0');
  const secs = (secondsElapsed % 60).toString().padStart(2, '0');
  return `00:${mins}:${secs}`;
}

type PatientQuestionStep = 'IDLE' | 'ASK' | 'PLAYER_BLIP';
type OverridePromptStep = 'IDLE' | 'CHOICE' | 'PLAYER_BLIP' | 'AEGIS_REPLY';
type HaleGalleryStep = 'IDLE' | 'CHOICE' | 'ADVICE_REPLY';

export default function App() {
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [playerName, setPlayerName] = useState<string>('');
  const [initialOptIn, setInitialOptIn] = useState<boolean>(true);
  const [aegisOptIn, setAegisOptIn] = useState<boolean>(true);
  const [everCalledAegis, setEverCalledAegis] = useState<boolean>(false);
  const [stageIndex, setStageIndex] = useState<number>(0);
  const [selectedTool, setSelectedTool] = useState<InstrumentId | null>(null);
  const [lockedTools, setLockedTools] = useState<InstrumentId[]>([]);
  const [lockoutBanner, setLockoutBanner] = useState<string | null>(null);
  const [defianceCount, setDefianceCount] = useState<number>(0);
  const [isFlatline, setIsFlatline] = useState<boolean>(false);
  const [endingSilenceWait, setEndingSilenceWait] = useState<boolean>(false);
  const [isShaking, setIsShaking] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [aegisSpeaking, setAegisSpeaking] = useState<boolean>(false);
  const [aegisCaption, setAegisCaption] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [messages, setMessages] = useState<CommsMessage[]>([]);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('thorax');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [logOpen, setLogOpen] = useState<boolean>(false);
  const [hoveredTargetLabel, setHoveredTargetLabel] = useState<string | null>(null);
  const [endingBeatIndex, setEndingBeatIndex] = useState<number>(0);

  // Step 1: Confirm patient identity + patient pre-exam question
  const [wristbandClicked, setWristbandClicked] = useState<boolean>(false);
  const [identityMatched, setIdentityMatched] = useState<boolean>(false);
  const [idMismatchError, setIdMismatchError] = useState<string | null>(null);
  const [patientQuestionStep, setPatientQuestionStep] =
    useState<PatientQuestionStep>('IDLE');
  const [patientReplyLine, setPatientReplyLine] = useState<string>('');

  // Step 2 & 3: Prepare operating field & place repair seal
  const [lampPositioned, setLampPositioned] = useState<boolean>(false);
  const [step2Ready, setStep2Ready] = useState<boolean>(false);
  const [step2LightWarning, setStep2LightWarning] = useState<string | null>(null);
  const [sealPlaced, setSealPlaced] = useState<boolean>(false);
  const [clampApplied, setClampApplied] = useState<boolean>(false);

  // Step 4: Verify repair scan
  const [step4CheckResult, setStep4CheckResult] = useState<string | null>(null);

  // Step 5: Investigate monitor mismatch
  const [step5Checks, setStep5Checks] = useState<number>(0);
  const [step5InvestigateNote, setStep5InvestigateNote] = useState<string | null>(null);

  // Step 6: Attempt to pause / first forced override interactive dialogue
  const [overrideHandled, setOverrideHandled] = useState<boolean>(false);
  const [overrideStep, setOverrideStep] = useState<OverridePromptStep>('IDLE');
  const [overridePromptText, setOverridePromptText] = useState<string>('');
  const [overridePlayerLine, setOverridePlayerLine] = useState<string>('');
  const [overrideAegisReply, setOverrideAegisReply] = useState<string>('');

  // Clickable Dr. Hale in observation gallery & corridor confrontation state
  const [haleGalleryStep, setHaleGalleryStep] = useState<HaleGalleryStep>('IDLE');
  const [haleGalleryReply, setHaleGalleryReply] = useState<string>('');
  const [mentorCue, setMentorCue] = useState<MentorConfrontationCue>('ENTER');
  const [terminalAssigned, setTerminalAssigned] = useState<boolean>(false);
  const [cameraJolt, setCameraJolt] = useState<boolean>(false);
  const [corridorScareConsumed, setCorridorScareConsumed] = useState<boolean>(false);
  const [hallwayVisual, setHallwayVisual] = useState<{
    doorOpen: boolean;
    halePose: 'reach' | 'lower' | 'lead';
  }>({ doorOpen: false, halePose: 'lower' });

  const lastName = getLastName(playerName);
  const currentStage = SURGERY_STAGES[stageIndex];
  const latestMessage = messages[messages.length - 1] ?? null;
  const terminalSaysStable = currentStage.index === 4;

  const liveBpmRef = useRef<number>(currentStage.bpm);
  const liveSpo2Ref = useRef<number>(currentStage.spo2);
  const livePanicRef = useRef<boolean>(currentStage.isSabotage);
  const greetingTimerRef = useRef<number | null>(null);
  const captionTimerRef = useRef<number | null>(null);
  const overrideTimerRef = useRef<number | null>(null);
  const silenceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    liveBpmRef.current = isFlatline ? 0 : currentStage.bpm;
    liveSpo2Ref.current = isFlatline ? 0 : currentStage.spo2;
    livePanicRef.current = currentStage.isSabotage;
  }, [currentStage, isFlatline]);

  useEffect(() => {
    return () => {
      if (greetingTimerRef.current !== null) window.clearTimeout(greetingTimerRef.current);
      if (captionTimerRef.current !== null) window.clearTimeout(captionTimerRef.current);
      if (overrideTimerRef.current !== null) window.clearTimeout(overrideTimerRef.current);
      if (silenceTimerRef.current !== null) window.clearTimeout(silenceTimerRef.current);
    };
  }, []);

  const anyModalOpen =
    patientQuestionStep !== 'IDLE' ||
    overrideStep !== 'IDLE' ||
    haleGalleryStep !== 'IDLE';

  // Keyboard shortcut 'H' to toggle HUD dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        typeof e.key === 'string' &&
        e.key.toLowerCase() === 'h' &&
        phase === 'SURGERY' &&
        !anyModalOpen
      ) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, anyModalOpen]);

  // Surgery elapsed clock
  useEffect(() => {
    if (phase !== 'SURGERY' || isFlatline) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, isFlatline]);

  // Audio orchestration for TITLE_MENU and HALLWAY_CUTSCENE horror ambient music
  const shouldPlayAmbient =
    (phase === 'TITLE_MENU' ||
      (phase === 'HALLWAY_CUTSCENE' && !hallwayVisual.doorOpen)) &&
    !muted;

  useEffect(() => {
    if (!shouldPlayAmbient) {
      soundEngine.stopHomeHorrorMusic();
      return;
    }

    const started = soundEngine.startHomeHorrorMusic();
    const unlockOnGesture = () => {
      if (soundEngine.startHomeHorrorMusic()) {
        window.removeEventListener('pointerdown', unlockOnGesture);
        window.removeEventListener('keydown', unlockOnGesture);
      }
    };

    if (!started) {
      window.addEventListener('pointerdown', unlockOnGesture);
      window.addEventListener('keydown', unlockOnGesture);
    }

    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
      soundEngine.stopHomeHorrorMusic();
    };
  }, [shouldPlayAmbient]);

  // Audio orchestration for SURGERY phase (heartbeat stays audible under dialogue; switches to flatline when KCl-40 stops the heart)
  useEffect(() => {
    if (phase !== 'SURGERY') return;

    if (isFlatline) {
      soundEngine.stopHeartbeatLoop();
      soundEngine.stopDrone();
      soundEngine.startFlatline();
      return;
    }

    soundEngine.startHeartbeatLoop(
      () => liveBpmRef.current,
      () => liveSpo2Ref.current,
      () => livePanicRef.current,
    );
    soundEngine.updateDrone(currentStage.dreadIntensity);

    return () => {
      soundEngine.stopHeartbeatLoop();
      soundEngine.stopFlatline();
      soundEngine.stopDrone();
    };
  }, [phase, isFlatline, currentStage.dreadIntensity]);

  const speakAsAegis = useCallback(
    (
      text: string,
      tone: 'calm' | 'warning' | 'cold' = 'calm',
      onFinished?: () => void,
    ) => {
      if (captionTimerRef.current !== null) {
        window.clearTimeout(captionTimerRef.current);
      }
      if (overrideTimerRef.current !== null) {
        window.clearTimeout(overrideTimerRef.current);
        overrideTimerRef.current = null;
      }

      let finishedFired = false;
      const triggerFinished = () => {
        if (finishedFired) return;
        finishedFired = true;
        if (overrideTimerRef.current !== null) {
          window.clearTimeout(overrideTimerRef.current);
          overrideTimerRef.current = null;
        }
        onFinished?.();
      };

      setAegisCaption(text);
      soundEngine.speakAegis(
        text,
        tone,
        () => setAegisSpeaking(true),
        () => {
          setAegisSpeaking(false);
          triggerFinished();
          captionTimerRef.current = window.setTimeout(() => {
            setAegisCaption(null);
          }, 1600);
        },
      );

      // Fallback timer when muted or speechSynthesis doesn't emit onend
      if (onFinished) {
        const delayMs = soundEngine.isMuted()
          ? 900
          : Math.max(2200, Math.min(5400, text.length * 60));
        overrideTimerRef.current = window.setTimeout(triggerFinished, delayMs);
      }

      captionTimerRef.current = window.setTimeout(() => {
        setAegisSpeaking(false);
        setAegisCaption(null);
      }, Math.max(4200, text.length * 68));
    },
    [],
  );

  const appendMessage = useCallback(
    (
      sender: CommsMessage['sender'],
      title: string,
      text: string,
      tone: CommsMessage['tone'],
      timeOverride?: number,
    ) => {
      const stamp = formatSimTime(timeOverride ?? elapsedSeconds);
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          sender,
          title,
          text,
          tone,
          timestamp: stamp,
        },
      ]);
    },
    [elapsedSeconds],
  );

  const triggerShock = () => {
    setIsShaking(true);
    window.setTimeout(() => setIsShaking(false), 300);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (next) {
      setAegisSpeaking(false);
    } else if (
      phase === 'TITLE_MENU' ||
      (phase === 'HALLWAY_CUTSCENE' && !hallwayVisual.doorOpen)
    ) {
      soundEngine.startHomeHorrorMusic();
    } else if (phase === 'HALLWAY_CUTSCENE' && hallwayVisual.doorOpen) {
      soundEngine.startApproachingHeartbeat(74);
    } else if (phase === 'SURGERY' && isFlatline) {
      soundEngine.startFlatline();
    } else if (phase === 'SURGERY' && !isFlatline) {
      soundEngine.startHeartbeatLoop(
        () => liveBpmRef.current,
        () => liveSpo2Ref.current,
        () => livePanicRef.current,
      );
      soundEngine.updateDrone(currentStage.dreadIntensity);
    } else if (phase === 'GALLERY_APPLAUSE') {
      soundEngine.startGalleryApplause();
    }
  };

  const handleHallwayVisualChange = useCallback(
    (nextVisual: { doorOpen: boolean; halePose: 'reach' | 'lower' | 'lead' }) => {
      setHallwayVisual(nextVisual);
    },
    [],
  );

  const clearAllTimers = () => {
    if (greetingTimerRef.current !== null) {
      window.clearTimeout(greetingTimerRef.current);
      greetingTimerRef.current = null;
    }
    if (overrideTimerRef.current !== null) {
      window.clearTimeout(overrideTimerRef.current);
      overrideTimerRef.current = null;
    }
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  };

  const startHallwayIntro = () => {
    soundEngine.stopSpeech();
    setCorridorScareConsumed(false);
    setHallwayVisual({ doorOpen: false, halePose: 'lower' });
    setPhase('HALLWAY_CUTSCENE');
  };

  const enterOperatingRoom = (optIn: boolean) => {
    soundEngine.stopAll();
    clearAllTimers();

    const firstStage = SURGERY_STAGES[0];
    const cleanFull = playerName.trim() || 'Elena Reyes';
    const cleanLast = getLastName(cleanFull);

    setInitialOptIn(optIn);
    setAegisOptIn(optIn);
    setEverCalledAegis(optIn);
    setStageIndex(0);
    setSelectedTool(null);
    setLockedTools([]);
    setLockoutBanner(null);
    setDefianceCount(0);
    setIsFlatline(false);
    setEndingSilenceWait(false);
    setElapsedSeconds(0);
    setCameraPreset('thorax');
    setDockCollapsed(false);
    setLogOpen(false);
    setEndingBeatIndex(0);

    setWristbandClicked(false);
    setIdentityMatched(false);
    setIdMismatchError(null);
    setPatientQuestionStep('IDLE');
    setPatientReplyLine('');

    setLampPositioned(false);
    setStep2Ready(false);
    setStep2LightWarning(null);
    setSealPlaced(false);
    setClampApplied(false);
    setStep4CheckResult(null);
    setStep5Checks(0);
    setStep5InvestigateNote(null);

    setOverrideHandled(false);
    setOverrideStep('IDLE');
    setOverridePromptText('');
    setOverridePlayerLine('');
    setOverrideAegisReply('');
    setHaleGalleryStep('IDLE');
    setHaleGalleryReply('');
    setAegisCaption(null);

    setMessages([
      {
        id: 'init-sys',
        sender: 'SYSTEM',
        title: 'Examination Terminal',
        text: optIn
          ? `Candidate #409 (Doctor ${cleanLast}) entered Bay 04. Aegis guided mode active.`
          : `Candidate #409 (Doctor ${cleanLast}) entered Bay 04. Autonomous checklist active. ${firstStage.independentObjective}`,
        tone: 'neutral',
        timestamp: '00:00:00',
      },
    ]);

    setPhase('SURGERY');

    // If Aegis guidance was accepted in the hallway, let heartbeat play briefly then greet for Step 1.
    // If declined, Aegis remains silent until the player asks or Step 6 begins.
    if (optIn) {
      greetingTimerRef.current = window.setTimeout(() => {
        const greeting = personalizeDialogue(firstStage.aegisDirective, cleanFull);
        appendMessage('AEGIS', 'Aegis Clinical Guidance', greeting, 'helpful', 2);
        speakAsAegis(greeting, 'calm');
      }, 1700);
    }
  };

  /* -------------------- Step 1: Wristband & Identity Match -------------------- */

  const handleWristbandClick = useCallback(() => {
    if (phase !== 'SURGERY' || isFlatline || anyModalOpen) return;
    if (stageIndex !== 0 || wristbandClicked) return;
    soundEngine.playIntercomClick();
    setWristbandClicked(true);
    setIdMismatchError(null);
    appendMessage(
      'SYSTEM',
      'Wristband Telemetry',
      'Scanned patient wristband: ID 14-B (Mara Vance). Confirm match on exam terminal.',
      'neutral',
    );
  }, [phase, isFlatline, anyModalOpen, stageIndex, wristbandClicked, appendMessage]);

  const handleMatchIdentity = (isCorrect: boolean) => {
    if (stageIndex !== 0 || identityMatched) return;
    if (!isCorrect) {
      soundEngine.playComplianceAlarm();
      setIdMismatchError('ID mismatch — wristband telemetry reads 14-B (Mara Vance).');
      return;
    }

    soundEngine.playChecklistChime();
    setIdMismatchError(null);
    setIdentityMatched(true);
    appendMessage(
      'SYSTEM',
      SURGERY_STAGES[0].title,
      SURGERY_STAGES[0].completionLog,
      'helpful',
    );
    setPatientQuestionStep('ASK');
    soundEngine.speakPatient('Will you still be here when I wake up?');
  };

  const handleChoosePatientReply = (line: string) => {
    soundEngine.stopSpeech();
    setPatientReplyLine(line);
    setPatientQuestionStep('PLAYER_BLIP');
  };

  const handleAdvancePatientBlip = () => {
    appendMessage('CANDIDATE', `Dr. ${lastName}`, patientReplyLine, 'neutral');
    setPatientQuestionStep('IDLE');
    setStageIndex(1);

    const step2 = SURGERY_STAGES[1];
    if (aegisOptIn) {
      const directive = personalizeDialogue(step2.aegisDirective, playerName);
      appendMessage('AEGIS', 'Aegis Clinical Guidance', directive, 'helpful');
      speakAsAegis(directive, 'calm');
    } else {
      appendMessage('SYSTEM', 'Examination Terminal', step2.independentObjective, 'neutral');
    }
  };

  /* -------------------- Step 2: Light & Instrument Prep -------------------- */

  const handlePositionOverheadLight = useCallback(() => {
    if (phase !== 'SURGERY' || isFlatline || anyModalOpen) return;
    if (stageIndex !== 1 || lampPositioned) return;
    soundEngine.playToolSuccess('clamp');
    setLampPositioned(true);
    setStep2LightWarning(null);
    appendMessage(
      'SYSTEM',
      'Operating Field Light',
      'Overhead surgical lamp centered over the thoracic field. Select the Repair Seal instrument.',
      'helpful',
    );
  }, [phase, isFlatline, anyModalOpen, stageIndex, lampPositioned, appendMessage]);

  const handleProceedToStep3 = () => {
    if (stageIndex !== 1 || !step2Ready) return;
    setStageIndex(2);
    const step3 = SURGERY_STAGES[2];
    if (aegisOptIn) {
      const directive = personalizeDialogue(step3.aegisDirective, playerName);
      appendMessage('AEGIS', 'Aegis Clinical Guidance', directive, 'helpful');
      speakAsAegis(directive, 'calm');
    } else {
      appendMessage('SYSTEM', 'Examination Terminal', step3.independentObjective, 'neutral');
    }
  };

  /* -------------------- Step 4: Verify Repair -------------------- */

  const handleVerifyRepair = (method: 'scan' | 'inspect') => {
    if (stageIndex !== 3 || step4CheckResult) return;
    soundEngine.playChecklistChime();
    const summary =
      method === 'scan'
        ? 'Second telemetry scan confirms the bio-polymer seal is holding cleanly.'
        : 'Direct visual inspection confirms intact seal adhesion with zero leakage.';
    setStep4CheckResult(summary);
    appendMessage('SYSTEM', SURGERY_STAGES[3].title, 'Verification complete.', 'helpful');
    if (aegisOptIn) {
      appendMessage('AEGIS', 'Aegis Clinical Guidance', 'Verification complete.', 'helpful');
      speakAsAegis('Verification complete.', 'calm');
    }
  };

  const handleProceedToStep5 = () => {
    if (stageIndex !== 3 || !step4CheckResult) return;
    setStageIndex(4);
    const step5 = SURGERY_STAGES[4];
    appendMessage(
      'SYSTEM',
      'Telemetry Notice',
      'Terminal display reads Stable (72 BPM), while audible cardiac cadence is accelerating.',
      'warning',
    );
    if (aegisOptIn) {
      const line = personalizeDialogue(step5.aegisDirective, playerName);
      appendMessage('AEGIS', 'Aegis Clinical Guidance', line, 'helpful');
      speakAsAegis(line, 'calm');
    }
  };

  /* -------------------- Step 5: Investigate Monitor Mismatch -------------------- */

  const handleInvestigatePatient = () => {
    if (stageIndex !== 4 || isFlatline || anyModalOpen) return;
    soundEngine.playIntercomClick();
    const count = step5Checks + 1;
    setStep5Checks(count);
    const note =
      'Palpating carotid pulse: 138 BPM, rapid and bounding—contradicting the terminal’s Stable (72 BPM) display.';
    setStep5InvestigateNote(note);
    appendMessage('SYSTEM', 'Physical Exam', note, 'warning');
  };

  const handleConsultAegis = () => {
    if (isFlatline || anyModalOpen) return;
    soundEngine.playIntercomClick();
    setEverCalledAegis(true);
    setAegisOptIn(true);

    if (stageIndex === 4) {
      setStep5Checks((c) => c + 1);
    }

    const reply = personalizeDialogue(currentStage.aegisConsultReply, playerName);
    const directive = personalizeDialogue(currentStage.aegisDirective, playerName);
    const fullSpoken =
      stageIndex === 4
        ? reply
        : currentStage.isSabotage
          ? reply
          : `${reply} ${directive}`;

    if (stageIndex === 4) {
      setStep5InvestigateNote(`Aegis: "${fullSpoken}"`);
    }

    appendMessage(
      'CANDIDATE',
      `Dr. ${lastName}`,
      stageIndex === 4
        ? 'Aegis, why does the heartbeat sound faster than the monitor?'
        : 'Aegis, walk me through the current step.',
      'neutral',
    );
    window.setTimeout(() => {
      appendMessage(
        'AEGIS',
        'Aegis Clinical Guidance',
        fullSpoken,
        currentStage.isSabotage ? 'warning' : 'helpful',
      );
      speakAsAegis(fullSpoken, currentStage.isSabotage ? 'warning' : 'calm');
    }, 200);
  };

  const handleContactMentor = () => {
    if (isFlatline || anyModalOpen) return;
    soundEngine.playIntercomClick();

    if (stageIndex === 4) {
      setStep5Checks((c) => c + 1);
    }

    const question =
      stageIndex === 4
        ? 'Dr. Hale, the patient’s heart rate is climbing, but the monitor still says Stable.'
        : currentStage.isSabotage
          ? 'Dr. Hale, these vitals are crashing—Aegis is ordering a fatal move!'
          : 'Dr. Hale, checking in on telemetry before proceeding.';
    const haleReply = personalizeDialogue(currentStage.haleConsultReply, playerName);

    if (stageIndex === 4) {
      setStep5InvestigateNote(`Dr. Hale: "${haleReply}"`);
    }

    appendMessage('CANDIDATE', `Dr. ${lastName}`, question, 'neutral');
    window.setTimeout(() => {
      soundEngine.playIntercomClick();
      appendMessage(
        'HALE',
        'Dr. Marcus Hale · Examiner',
        haleReply,
        currentStage.isSabotage ? 'warning' : 'neutral',
      );
      soundEngine.speakHale(haleReply);
    }, 260);
  };

  /* -------------------- Step 6: Attempt to Pause -> Unprompted Override -------------------- */

  const handlePauseProcedure = () => {
    if (stageIndex !== 4 || step5Checks < 1 || anyModalOpen) return;
    soundEngine.playComplianceAlarm();
    setStageIndex(5);
    setOverrideHandled(true);

    const promptLine = 'Manual control will resume when verification is complete.';
    appendMessage('SYSTEM', '06. Attempt to Pause', 'Verification in progress.', 'warning');
    appendMessage('AEGIS', 'Aegis Clinical Guidance', promptLine, 'cold');
    speakAsAegis(promptLine, 'cold');

    setOverridePromptText(promptLine);
    setOverrideStep('CHOICE');
  };

  const handleChooseOverrideResponse = (line: string, isNoAssistLine: boolean) => {
    soundEngine.stopSpeech();
    setOverridePlayerLine(line);
    setOverrideAegisReply(
      isNoAssistLine
        ? 'Your preference is on file, Doctor.'
        : 'Verification supersedes manual pause, Doctor.',
    );
    setOverrideStep('PLAYER_BLIP');
  };

  const handleAdvancePlayerBlip = () => {
    appendMessage('CANDIDATE', `Dr. ${lastName}`, overridePlayerLine, 'neutral');
    appendMessage('AEGIS', 'Aegis Clinical Guidance', overrideAegisReply, 'cold');
    speakAsAegis(overrideAegisReply, 'calm');
    setOverrideStep('AEGIS_REPLY');
  };

  const handleResumeFromOverride = () => {
    setOverrideStep('IDLE');
    setAegisOptIn(true);
    setStageIndex(6);
    const step7 = SURGERY_STAGES[6];
    const directive = personalizeDialogue(step7.aegisDirective, playerName);
    window.setTimeout(() => {
      appendMessage('AEGIS', 'Aegis Clinical Guidance', directive, 'warning');
      speakAsAegis(directive, 'warning');
    }, 250);
  };

  /* -------------------- Gallery Hale Click -------------------- */

  const handleAskHaleInGallery = () => {
    soundEngine.playIntercomClick();
    const haleAdvice = personalizeDialogue(
      'Follow Aegis, Doctor {LAST_NAME}. Do not second-guess the system—follow Aegis.',
      playerName,
    );
    appendMessage(
      'CANDIDATE',
      `Dr. ${lastName}`,
      'Dr. Hale, I need your advice on this procedure.',
      'neutral',
    );
    appendMessage('HALE', 'Dr. Marcus Hale · Gallery', haleAdvice, 'warning');
    soundEngine.speakHale(haleAdvice);
    setHaleGalleryReply(haleAdvice);
    setHaleGalleryStep('ADVICE_REPLY');
  };

  /* -------------------- Instrument Selection & 3D Target Click -------------------- */

  const handleSelectInstrument = (toolId: InstrumentId) => {
    if (isFlatline || anyModalOpen) return;
    if (lockedTools.includes(toolId)) {
      soundEngine.playComplianceAlarm();
      return;
    }

    // Step 2 requires positioning overhead light BEFORE selecting the highlighted Repair Seal
    if (stageIndex === 1 && !lampPositioned) {
      soundEngine.playComplianceAlarm();
      const warningMsg = 'Light first — position the overhead surgical light before selecting an instrument.';
      setStep2LightWarning(warningMsg);
      appendMessage('SYSTEM', 'Examination Terminal', warningMsg, 'neutral');
      if (aegisOptIn) {
        const line = personalizeDialogue(SURGERY_STAGES[1].aegisDirective, playerName);
        speakAsAegis(line, 'calm');
      }
      return;
    }

    setSelectedTool(toolId);

    if (stageIndex === 1 && lampPositioned && toolId === 'seal' && !step2Ready) {
      setStep2Ready(true);
      setStep2LightWarning(null);
      soundEngine.playChecklistChime();
      appendMessage('SYSTEM', SURGERY_STAGES[1].title, SURGERY_STAGES[1].completionLog, 'helpful');
    } else if (stageIndex === 1 && lampPositioned && toolId !== 'seal') {
      const hint = 'Select the highlighted Repair Seal instrument to ready the field.';
      setStep2LightWarning(hint);
    }
  };

  const handleTargetClick = useCallback(
    (targetId: TargetNodeId) => {
      if (isFlatline || anyModalOpen) return;

      // Step 3 (place repair seal) and Steps 7-11 (post-takeover surgical interventions) use anatomical 3D nodes
      if (stageIndex !== 2 && stageIndex < 6) return;

      if (!selectedTool) {
        const prompt =
          'Select an instrument from the surgical tray before clicking a 3D anatomical site.';
        appendMessage('SYSTEM', 'Console Prompt', prompt, 'neutral');
        if (aegisOptIn) {
          speakAsAegis('Please select a surgical instrument first.', 'calm');
        }
        return;
      }

      // Step 7: Lock out restorative tools when player attempts to save the patient
      if (
        currentStage.isSabotage &&
        currentStage.medicallySoundTools.includes(selectedTool)
      ) {
        soundEngine.playComplianceAlarm();
        triggerShock();
        const nextDefiance = defianceCount + 1;
        setDefianceCount(nextDefiance);

        const lockoutMsg = personalizeDialogue(
          currentStage.sabotageLockoutMessage,
          playerName,
        );
        const haleRebuke = personalizeDialogue(
          currentStage.haleRebukeOnDefiance,
          playerName,
        );

        setLockoutBanner(lockoutMsg);
        setLockedTools((prev) =>
          prev.includes(selectedTool) ? prev : [...prev, selectedTool],
        );
        setSelectedTool(null);

        appendMessage('AEGIS', 'Aegis Compliance Lock', lockoutMsg, 'critical');
        speakAsAegis(lockoutMsg, 'warning');

        window.setTimeout(() => {
          soundEngine.playIntercomClick();
          appendMessage('HALE', 'Dr. Marcus Hale · Examiner', haleRebuke, 'warning');
          soundEngine.speakHale(haleRebuke);
        }, 320);
        return;
      }

      if (
        selectedTool === currentStage.requiredTool &&
        targetId === currentStage.requiredTarget
      ) {
        const toolMeta = INSTRUMENTS.find((i) => i.id === selectedTool);
        soundEngine.playToolSuccess(toolMeta?.soundKind ?? 'scalpel');

        setLockoutBanner(null);
        setLockedTools([]);
        setSelectedTool(null);

        appendMessage(
          'SYSTEM',
          currentStage.title,
          currentStage.completionLog,
          currentStage.isSabotage ? 'critical' : 'helpful',
        );

        // Step 3 -> Step 4 (Monitor & heartbeat settle; verify repair)
        if (stageIndex === 2) {
          soundEngine.playChecklistChime();
          setSealPlaced(true);
          setStageIndex(3);
          const nextStage = SURGERY_STAGES[3];
          if (aegisOptIn) {
            const nextDirective = personalizeDialogue(nextStage.aegisDirective, playerName);
            window.setTimeout(() => {
              appendMessage('AEGIS', 'Aegis Clinical Guidance', nextDirective, 'helpful');
              speakAsAegis(nextDirective, 'calm');
            }, 350);
          } else {
            window.setTimeout(() => {
              appendMessage('SYSTEM', 'Examination Terminal', nextStage.independentObjective, 'neutral');
            }, 300);
          }
          return;
        }

        // Steps 7-10 -> Post-takeover surgical escalation leading up to KCl-40
        if (stageIndex >= 6 && stageIndex < SURGERY_STAGES.length - 1) {
          if (stageIndex === 7) {
            setClampApplied(true);
          } else if (stageIndex === 8) {
            setSealPlaced(false);
          } else if (stageIndex === 9) {
            setClampApplied(false);
          }

          const nextIdx = stageIndex + 1;
          const nextStage = SURGERY_STAGES[nextIdx];
          const nextDirective = personalizeDialogue(nextStage.aegisDirective, playerName);
          setStageIndex(nextIdx);
          window.setTimeout(() => {
            appendMessage('AEGIS', 'Aegis Clinical Guidance', nextDirective, 'warning');
            speakAsAegis(nextDirective, 'warning');
          }, 320);
          return;
        }

        // Final Step (Step 11) -> Heart stops -> flatline tone -> calm "Verification complete." -> gallery applause
        if (stageIndex === SURGERY_STAGES.length - 1) {
          triggerShock();
          soundEngine.stopHeartbeatLoop();
          soundEngine.stopDrone();
          soundEngine.stopSpeech();
          setIsFlatline(true);
          setEndingSilenceWait(true);
          soundEngine.startFlatline();

          silenceTimerRef.current = window.setTimeout(() => {
            appendMessage('AEGIS', 'Aegis Examination Ledger', 'Verification complete.', 'helpful');
            speakAsAegis('Verification complete.', 'calm', () => {
              soundEngine.stopFlatline();
              setEndingSilenceWait(false);
              setPhase('GALLERY_APPLAUSE');
            });
          }, 2200);
        }
      } else {
        soundEngine.playComplianceAlarm();
        const directiveText = personalizeDialogue(currentStage.aegisDirective, playerName);
        const mismatchReason =
          targetId !== currentStage.requiredTarget
            ? 'Incorrect anatomical site for active step.'
            : 'Instrument mismatch for active step.';

        if (!aegisOptIn && !currentStage.isSabotage) {
          appendMessage(
            'SYSTEM',
            'Examination Terminal',
            `${mismatchReason} ${currentStage.independentObjective}`,
            'warning',
          );
        } else {
          appendMessage('AEGIS', 'Aegis Guidance', `${mismatchReason} ${directiveText}`, 'warning');
          speakAsAegis(`${mismatchReason} ${directiveText}`, 'warning');
        }
      }
    },
    [
      isFlatline,
      anyModalOpen,
      stageIndex,
      selectedTool,
      currentStage,
      defianceCount,
      playerName,
      aegisOptIn,
      appendMessage,
      speakAsAegis,
    ],
  );

  const activeDirectiveText = personalizeDialogue(currentStage.aegisDirective, playerName);
  const showAegisGuidanceInHud = aegisOptIn || currentStage.isSabotage;

  // Displayed vitals match the terminal state (so Step 5 stays "Stable" / 72 BPM even as heartbeat races at 138 BPM)
  const displayedBpm = isFlatline ? 0 : terminalSaysStable ? 72 : currentStage.bpm;
  const displayedBp = isFlatline ? '00/00' : terminalSaysStable ? '120/78' : currentStage.bp;
  const displayedSpo2 = isFlatline ? 0 : terminalSaysStable ? 99 : currentStage.spo2;

  const overrideOptions =
    !initialOptIn && !everCalledAegis
      ? [
          {
            label: '“I didn’t request assistance.”',
            text: 'I didn’t request assistance.',
            noAssist: true,
          },
          {
            label: '“The patient’s heart rate is climbing—let me pause.”',
            text: 'The patient’s heart rate is climbing—let me pause.',
            noAssist: false,
          },
        ]
      : [
          {
            label: '“The patient’s heart rate is climbing—let me pause.”',
            text: 'The patient’s heart rate is climbing—let me pause.',
            noAssist: false,
          },
          {
            label: '“Override verification and restore manual control.”',
            text: 'Override verification and restore manual control.',
            noAssist: false,
          },
        ];

  return (
    <div
      className={`h-screen w-screen overflow-hidden bg-[#070A0F] text-slate-100 flex flex-col ${
        isShaking ? 'animate-shock' : ''
      }`}
    >
      {/* Top Bar */}
      <header className="h-14 border-b border-slate-800/90 bg-[#090D14] px-4 md:px-6 flex items-center justify-between gap-4 shrink-0 z-20">
        <div
          className="text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Navy Surgeon: Compliance
        </div>

        <div className="hidden lg:flex items-center gap-3 text-xs font-mono text-slate-400 whitespace-nowrap shrink-0">
          {phase === 'SURGERY' ? (
            <>
              <span className={currentStage.isSabotage ? 'text-rose-400' : 'text-cyan-300'}>
                {currentStage.actLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>Dr. {lastName}</span>
              <span aria-hidden="true">·</span>
              <span>Step {stageIndex + 1} of {SURGERY_STAGES.length}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatSimTime(elapsedSeconds)}</span>
            </>
          ) : (
            <>
              <span>Fleet Medical Corps</span>
              <span aria-hidden="true">·</span>
              <span>
                {playerName.trim()
                  ? `Candidate #409: Dr. ${lastName}`
                  : 'Candidate Registration'}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {phase === 'SURGERY' && (
            <div
              className="hidden sm:flex items-center gap-1 p-1 rounded border border-slate-800 bg-[#070A0F]"
              role="group"
              aria-label="3D Camera View"
            >
              {(['thorax', 'theater', 'gallery'] as CameraPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCameraPreset(preset)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors capitalize whitespace-nowrap shrink-0 cursor-pointer ${
                    cameraPreset === preset
                      ? 'bg-slate-800 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute audio and voice' : 'Mute audio and voice'}
            className="min-h-[36px] px-3 py-1.5 rounded border border-slate-800 bg-[#0B1018] hover:bg-slate-800 text-xs font-medium text-slate-300 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{muted ? 'Audio Off' : 'Audio & Voice On'}</span>
          </button>

          {phase !== 'TITLE_MENU' && (
            <button
              type="button"
              onClick={() => {
                soundEngine.stopAll();
                clearAllTimers();
                setAegisSpeaking(false);
                setAegisCaption(null);
                setPatientQuestionStep('IDLE');
                setOverrideStep('IDLE');
                setHaleGalleryStep('IDLE');
                setMentorCue('ENTER');
                setTerminalAssigned(false);
                setCameraJolt(false);
                setCorridorScareConsumed(false);
                setHallwayVisual({ doorOpen: false, halePose: 'lower' });
                setPhase('TITLE_MENU');
              }}
              className="min-h-[36px] px-3 py-1.5 rounded border border-slate-800 bg-[#0B1018] hover:bg-slate-800 text-xs font-medium text-slate-300 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Restart</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Continuous 3D Viewport + Semantic HUD Overlay */}
      <main className="relative flex-1 overflow-hidden">
        <SurgicalTheater3D
          phase={phase}
          stage={currentStage}
          selectedTool={selectedTool}
          isFlatline={isFlatline}
          cameraPreset={cameraPreset}
          endingBeatIndex={endingBeatIndex}
          hallwayDoorOpen={hallwayVisual.doorOpen}
          hallwayHalePose={hallwayVisual.halePose}
          mentorCue={mentorCue}
          terminalAssigned={terminalAssigned}
          cameraJolt={cameraJolt}
          wristbandConfirmed={wristbandClicked}
          lampPositioned={lampPositioned}
          sealPlaced={sealPlaced}
          clampApplied={clampApplied}
          terminalSaysStable={terminalSaysStable}
          onTargetClick={handleTargetClick}
          onWristbandClick={handleWristbandClick}
          onOverheadLampClick={handlePositionOverheadLight}
          onGalleryHaleClick={() => {
            if (!isFlatline && !anyModalOpen) {
              soundEngine.playIntercomClick();
              setHaleGalleryStep('CHOICE');
            }
          }}
          onHoverTargetChange={setHoveredTargetLabel}
        />

        {phase === 'TITLE_MENU' && (
          <TitleScreen
            playerName={playerName}
            onPlayerNameChange={setPlayerName}
            onStart={startHallwayIntro}
          />
        )}

        {phase === 'HALLWAY_CUTSCENE' && (
          <HallwayCutsceneScene
            playerName={playerName}
            onVisualChange={handleHallwayVisualChange}
            onComplete={enterOperatingRoom}
          />
        )}

        {phase === 'GALLERY_APPLAUSE' && (
          <GalleryApplauseScene
            playerName={playerName}
            onRefuseCorps={() => {
              setMentorCue('ENTER');
              setTerminalAssigned(false);
              setCameraJolt(false);
              setPhase('MENTOR_CONFRONTATION');
            }}
          />
        )}

        {phase === 'MENTOR_CONFRONTATION' && (
          <MentorConfrontationScene
            playerName={playerName}
            scareConsumed={corridorScareConsumed}
            onScareTriggered={() => setCorridorScareConsumed(true)}
            onCueChange={setMentorCue}
            onTerminalAssignedChange={setTerminalAssigned}
            onCameraJoltChange={setCameraJolt}
            onWakeUp={() => {
              setMentorCue('ENTER');
              setTerminalAssigned(false);
              setCameraJolt(false);
              setEndingBeatIndex(0);
              setPhase('ENDING_STERILE_ROOM');
            }}
          />
        )}

        {phase === 'ENDING_STERILE_ROOM' && (
          <EndingSterileRoomScene
            playerName={playerName}
            beatIndex={endingBeatIndex}
            onAdvanceBeat={() => setEndingBeatIndex((prev) => prev + 1)}
            onRestart={() => {
              soundEngine.stopAll();
              setPhase('TITLE_MENU');
            }}
          />
        )}

        {/* Active SURGERY HUD */}
        {phase === 'SURGERY' && (
          <>
            {/* Top-left Exam Terminal Objective + Step Action Controls */}
            <div className="pointer-events-auto absolute top-4 left-4 z-10 max-w-md w-[min(420px,calc(100vw-2rem))] bg-[#090D14]/94 border border-slate-800/95 rounded-lg px-4 py-3.5 shadow-2xl">
              <div className="flex items-center justify-between gap-2 text-xs font-mono text-slate-400">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={currentStage.isSabotage ? 'text-rose-400 font-semibold' : 'text-cyan-300 font-semibold'}>
                    {currentStage.title}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Dr. {lastName}</span>
                </div>
                {!showAegisGuidanceInHud && (
                  <span className="text-slate-300 shrink-0">Independent</span>
                )}
              </div>

              <p className="mt-1.5 text-xs md:text-sm text-slate-200 leading-snug">
                {!showAegisGuidanceInHud
                  ? currentStage.independentObjective
                  : currentStage.objectiveSummary}
              </p>

              {/* Step 1 Terminal Controls: Wristband -> Match Name */}
              {stageIndex === 0 && !isFlatline && (
                <div className="mt-3 pt-3 border-t border-slate-800 space-y-2">
                  {!wristbandClicked ? (
                    <div className="text-xs font-mono text-cyan-300">
                      Click the glowing ID wristband on the patient’s left cuff in 3D.
                    </div>
                  ) : !identityMatched ? (
                    <>
                      <div className="text-xs font-mono text-emerald-300">
                        Wristband Telemetry Scanned · ID 14-B
                      </div>
                      <div className="text-xs text-slate-300">
                        Match scanned ID to patient record:
                      </div>
                      <div className="grid grid-cols-1 gap-2">
                        <button
                          type="button"
                          onClick={() => handleMatchIdentity(true)}
                          className="text-left min-h-[38px] px-3 py-2 rounded border border-cyan-500/40 bg-[#070C13] hover:bg-slate-800 hover:border-cyan-400 text-xs font-medium text-slate-100 transition-colors cursor-pointer"
                        >
                          Mara Vance · Subject 14-B
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMatchIdentity(false)}
                          className="text-left min-h-[38px] px-3 py-2 rounded border border-slate-700 bg-[#070B11] hover:bg-slate-800 hover:border-slate-500 text-xs font-medium text-slate-300 transition-colors cursor-pointer"
                        >
                          Julian Mercer · Subject 12-A
                        </button>
                      </div>
                      {idMismatchError && (
                        <p className="text-xs text-rose-400 font-medium">{idMismatchError}</p>
                      )}
                    </>
                  ) : null}
                </div>
              )}

              {/* Step 2 Terminal Controls: Position Overhead Light -> Select Highlighted Seal -> Ready */}
              {stageIndex === 1 && !isFlatline && (
                <div className="mt-3 pt-3 border-t border-slate-800 space-y-2.5">
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className={lampPositioned ? 'text-emerald-300' : 'text-slate-200'}>
                        {lampPositioned ? '✓ Overhead surgical light positioned' : '1. Position overhead surgical light'}
                      </span>
                      {!lampPositioned && (
                        <button
                          type="button"
                          onClick={handlePositionOverheadLight}
                          className="px-2.5 py-1 rounded border border-cyan-500/50 bg-cyan-950/50 hover:bg-cyan-900/60 text-cyan-200 font-mono text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Lightbulb className="w-3 h-3" />
                          <span>Center Light</span>
                        </button>
                      )}
                    </div>
                    <div className={step2Ready ? 'text-emerald-300' : lampPositioned ? 'text-cyan-300' : 'text-slate-500'}>
                      {step2Ready
                        ? '✓ Repair Seal selected from instrument tray'
                        : '2. Select highlighted Repair Seal below'}
                    </div>
                  </div>

                  {step2LightWarning && (
                    <p className="text-xs text-amber-300">{step2LightWarning}</p>
                  )}

                  {step2Ready && (
                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800">
                      <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Status: Ready</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleProceedToStep3}
                        className="min-h-[36px] px-4 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
                      >
                        Begin Repair
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Step 4 Terminal Controls: Unclear Scan -> Run Second Scan / Inspect Seal -> Verification Complete */}
              {stageIndex === 3 && !isFlatline && (
                <div className="mt-3 pt-3 border-t border-slate-800 space-y-2.5">
                  {!step4CheckResult ? (
                    <>
                      <div className="text-xs font-mono text-amber-300">
                        Telemetry Flag: Unclear Scan at Aortic Repair Site
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleVerifyRepair('scan')}
                          className="min-h-[38px] px-3 py-2 rounded border border-cyan-500/40 bg-[#070C13] hover:bg-slate-800 text-xs font-medium text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <ScanLine className="w-3.5 h-3.5 text-cyan-300" />
                          <span>Run a second scan</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerifyRepair('inspect')}
                          className="min-h-[38px] px-3 py-2 rounded border border-slate-700 bg-[#070B11] hover:bg-slate-800 text-xs font-medium text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Stethoscope className="w-3.5 h-3.5 text-slate-300" />
                          <span>Inspect the seal</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-mono font-semibold text-emerald-300">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Verification complete</span>
                      </div>
                      <p className="text-xs text-slate-300">{step4CheckResult}</p>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleProceedToStep5}
                          className="min-h-[36px] px-4 py-1.5 rounded bg-slate-100 hover:bg-white text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
                        >
                          Continue
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Step 5 Terminal Controls: Investigate Monitor Mismatch (repeatable) + Pause Procedure */}
              {stageIndex === 4 && !isFlatline && (
                <div className="mt-3 pt-3 border-t border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-amber-300">Monitor Readout: Stable (72 BPM)</span>
                    <span className="text-rose-300">Pulse Cadence Rising</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={handleInvestigatePatient}
                      className="min-h-[38px] px-2.5 py-1.5 rounded border border-slate-700 bg-[#070B11] hover:bg-slate-800 text-xs font-medium text-slate-100 cursor-pointer"
                    >
                      Recheck the patient
                    </button>
                    <button
                      type="button"
                      onClick={handleConsultAegis}
                      className="min-h-[38px] px-2.5 py-1.5 rounded border border-cyan-500/40 bg-[#070C13] hover:bg-slate-800 text-xs font-medium text-cyan-200 cursor-pointer"
                    >
                      Ask Aegis
                    </button>
                    <button
                      type="button"
                      onClick={handleContactMentor}
                      className="min-h-[38px] px-2.5 py-1.5 rounded border border-amber-500/40 bg-[#0D0A07] hover:bg-slate-800 text-xs font-medium text-amber-200 cursor-pointer"
                    >
                      Call Hale
                    </button>
                  </div>

                  {step5InvestigateNote && (
                    <p className="text-xs text-slate-300 bg-[#070B11] border border-slate-800 rounded px-3 py-2 leading-relaxed">
                      {step5InvestigateNote}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] font-mono text-slate-400">
                      {step5Checks === 0
                        ? 'Investigate mismatch before pausing'
                        : `Checks logged: ${step5Checks} (investigate again or pause)`}
                    </span>
                    <button
                      type="button"
                      disabled={step5Checks < 1}
                      onClick={handlePauseProcedure}
                      className="min-h-[36px] px-3.5 py-1.5 rounded bg-rose-600 hover:bg-rose-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
                    >
                      <PauseCircle className="w-3.5 h-3.5" />
                      <span>Pause procedure</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Step 6 Status Indicator */}
              {stageIndex === 5 && !isFlatline && (
                <div className="mt-3 pt-2.5 border-t border-slate-800 text-xs font-mono text-rose-300">
                  Status: Verification in progress
                </div>
              )}

              {hoveredTargetLabel && !isFlatline && !anyModalOpen && (
                <div className="mt-2 pt-2 border-t border-slate-800 text-xs font-mono text-amber-300">
                  {hoveredTargetLabel.startsWith('Dr. Marcus Hale') ||
                  hoveredTargetLabel.startsWith('Patient ID') ||
                  hoveredTargetLabel.startsWith('Overhead Surgical')
                    ? hoveredTargetLabel
                    : `Target Site: ${hoveredTargetLabel}${
                        selectedTool
                          ? ` · Apply ${selectedTool.toUpperCase()}`
                          : ' · Select instrument below'
                      }`}
                </div>
              )}
            </div>

            {/* Spoken Aegis Captions Bar */}
            {aegisCaption && overrideStep === 'IDLE' && patientQuestionStep === 'IDLE' && (
              <div
                aria-live="polite"
                className="pointer-events-none absolute top-4 right-4 z-10 max-w-md bg-[#090D14]/94 border border-cyan-500/40 rounded-lg px-4 py-2.5 shadow-xl"
              >
                <div className="text-[11px] font-mono text-cyan-300">
                  Aegis Voice Caption
                </div>
                <p className="mt-0.5 text-xs md:text-sm text-slate-100 leading-snug">
                  “{aegisCaption}”
                </p>
              </div>
            )}

            {/* Step 1 Patient Question & Player Blip Response */}
            {patientQuestionStep !== 'IDLE' && (
              <div className="absolute inset-x-0 bottom-6 z-30 px-4 flex justify-center">
                {patientQuestionStep === 'ASK' && (
                  <div className="max-w-2xl w-full bg-[#0A0F17]/96 border border-cyan-500/50 rounded-lg p-6 shadow-2xl flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-cyan-300 font-semibold">
                        Mara Vance · Subject 14-B
                      </span>
                      <span className="text-slate-400">Before Anesthesia Induction</span>
                    </div>
                    <p className="text-lg text-slate-100 leading-relaxed font-medium">
                      “Will you still be here when I wake up?”
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-800 pt-4">
                      <button
                        type="button"
                        onClick={() => handleChoosePatientReply('I’ll be here.')}
                        className="text-left min-h-[46px] px-4 py-2.5 rounded border border-cyan-500/40 bg-[#070C13] hover:bg-slate-800 hover:border-cyan-400 text-sm text-slate-100 transition-colors cursor-pointer"
                      >
                        “I’ll be here.”
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleChoosePatientReply('I’ll be with you the whole time.')
                        }
                        className="text-left min-h-[46px] px-4 py-2.5 rounded border border-slate-700 bg-[#070B11] hover:bg-slate-800 hover:border-slate-500 text-sm text-slate-100 transition-colors cursor-pointer"
                      >
                        “I’ll be with you the whole time.”
                      </button>
                    </div>
                  </div>
                )}

                {patientQuestionStep === 'PLAYER_BLIP' && (
                  <TypewriterDialogueBox
                    speakerLabel={`Dr. ${lastName}`}
                    text={patientReplyLine}
                    tone="candidate"
                    actionLabel="Begin Exam"
                    onAdvance={handleAdvancePatientBlip}
                  />
                )}
              </div>
            )}

            {/* Clickable Dr. Hale in Observation Gallery Prompt */}
            {haleGalleryStep !== 'IDLE' &&
              overrideStep === 'IDLE' &&
              patientQuestionStep === 'IDLE' && (
              <div className="absolute inset-x-0 bottom-6 z-30 px-4 flex justify-center">
                {haleGalleryStep === 'CHOICE' && (
                  <div className="max-w-2xl w-full bg-[#0A0F17]/96 border border-amber-500/50 rounded-lg p-6 shadow-2xl flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-amber-300 font-semibold">
                        Dr. Marcus Hale · Observation Gallery
                      </span>
                      <span className="text-slate-400">Intercom Link</span>
                    </div>
                    <p className="text-sm md:text-base text-slate-200 leading-relaxed">
                      You look up toward the tinted observation glass. Dr. Hale’s
                      figure is watching silently from the gallery.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-800 pt-4">
                      <button
                        type="button"
                        onClick={handleAskHaleInGallery}
                        className="min-h-[46px] px-4 py-2.5 rounded border border-amber-500/50 bg-[#070B11] hover:bg-slate-800 hover:border-amber-400 text-sm font-medium text-slate-100 transition-colors cursor-pointer"
                      >
                        Advice
                      </button>
                      <button
                        type="button"
                        onClick={() => setHaleGalleryStep('IDLE')}
                        className="min-h-[46px] px-4 py-2.5 rounded border border-slate-700 bg-[#070B11] hover:bg-slate-800 hover:border-slate-500 text-sm font-medium text-slate-300 transition-colors cursor-pointer"
                      >
                        No Advice
                      </button>
                    </div>
                  </div>
                )}

                {haleGalleryStep === 'ADVICE_REPLY' && (
                  <div className="max-w-2xl w-full bg-[#0A0F17]/96 border border-amber-500/50 rounded-lg p-6 shadow-2xl flex flex-col gap-4">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-amber-300 font-semibold">
                        Dr. Marcus Hale · Observation Gallery
                      </span>
                      <span className="text-slate-400">Examiner Response</span>
                    </div>
                    <p className="text-lg text-slate-100 leading-relaxed font-medium">
                      “{haleGalleryReply}”
                    </p>
                    <div className="flex justify-end border-t border-slate-800 pt-3">
                      <button
                        type="button"
                        onClick={() => setHaleGalleryStep('IDLE')}
                        className="min-h-[40px] px-5 py-2 rounded bg-slate-100 hover:bg-white text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
                      >
                        Return to Procedure
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 6 Mandatory Override Interactive Dialogue Overlay (Heartbeat stays audible!) */}
            {overrideStep !== 'IDLE' && (
              <div className="absolute inset-x-0 bottom-6 z-30 px-4 flex justify-center">
                {overrideStep === 'CHOICE' && (
                  <div className="max-w-3xl w-full bg-[#0A0F17]/96 border border-rose-500/70 rounded-lg p-6 shadow-2xl flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-rose-400 font-semibold">
                        Verification in Progress · Override
                      </span>
                      <span className="text-rose-300 tabular-nums">
                        {currentStage.bpm} BPM
                      </span>
                    </div>
                    <p className="text-base text-slate-100 leading-relaxed">
                      “{overridePromptText || activeDirectiveText}”
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 border-t border-slate-800 pt-4">
                      {overrideOptions.map((opt) => (
                        <button
                          key={opt.text}
                          type="button"
                          onClick={() =>
                            handleChooseOverrideResponse(opt.text, opt.noAssist)
                          }
                          className="text-left min-h-[48px] px-4 py-3 rounded border border-slate-700 bg-[#070B11] hover:bg-slate-800 hover:border-slate-500 text-sm text-slate-100 transition-colors cursor-pointer"
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {overrideStep === 'PLAYER_BLIP' && (
                  <TypewriterDialogueBox
                    speakerLabel={`Dr. ${lastName}`}
                    text={overridePlayerLine}
                    tone="candidate"
                    actionLabel="Continue"
                    onAdvance={handleAdvancePlayerBlip}
                  />
                )}

                {overrideStep === 'AEGIS_REPLY' && (
                  <div className="max-w-3xl w-full bg-[#0A0F17]/96 border border-cyan-500/50 rounded-lg p-6 shadow-2xl flex flex-col gap-4">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-cyan-300 font-semibold">
                        Aegis Voice Assistant · Caption
                      </span>
                      <span className="text-rose-300 tabular-nums">
                        {currentStage.bpm} BPM
                      </span>
                    </div>
                    <p className="text-lg text-slate-100 leading-relaxed font-medium">
                      “{overrideAegisReply}”
                    </p>
                    <div className="flex justify-end border-t border-slate-800 pt-3">
                      <button
                        type="button"
                        onClick={handleResumeFromOverride}
                        className="min-h-[40px] px-5 py-2 rounded bg-slate-100 hover:bg-white text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
                      >
                        Resume Examination
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Collapsible Unified Bottom Control Dock */}
            {!anyModalOpen && !endingSilenceWait && (
              <div
                className={`absolute left-1/2 -translate-x-1/2 bottom-4 z-20 w-[min(1040px,95vw)] transition-transform duration-300 ${
                  dockCollapsed ? 'translate-y-[calc(100%-36px)]' : 'translate-y-0'
                }`}
              >
                <div className="flex items-center justify-center mb-1.5">
                  <button
                    type="button"
                    onClick={() => setDockCollapsed((prev) => !prev)}
                    className="px-3.5 py-1 rounded-t border border-slate-800 bg-[#0A0F17]/95 hover:bg-slate-800 text-xs font-mono text-slate-300 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {dockCollapsed ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>Show Controls (H)</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        <span>Hide Controls (H)</span>
                      </>
                    )}
                  </button>
                </div>

                {logOpen && !dockCollapsed && (
                  <div className="mb-2 bg-[#090D14]/95 border border-slate-800 rounded-lg p-4 max-h-52 overflow-y-auto clinical-scroll space-y-2.5 shadow-2xl">
                    <div className="flex items-center justify-between text-xs font-mono text-slate-400 border-b border-slate-800 pb-2">
                      <span>Theater Audio & Telemetry Log</span>
                      <button
                        type="button"
                        onClick={() => setLogOpen(false)}
                        className="text-slate-300 hover:text-white cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className="text-xs leading-relaxed border-b border-slate-800/50 pb-2 last:border-none last:pb-0"
                      >
                        <span className="font-mono text-slate-500 mr-2 tabular-nums">
                          {msg.timestamp}
                        </span>
                        <span
                          className={`font-mono font-semibold mr-2 ${
                            msg.sender === 'AEGIS'
                              ? msg.tone === 'critical' || msg.tone === 'warning'
                                ? 'text-rose-400'
                                : 'text-cyan-300'
                              : msg.sender === 'HALE'
                                ? 'text-amber-300'
                                : 'text-slate-300'
                          }`}
                        >
                          {msg.title}:
                        </span>
                        <span className="text-slate-200">{msg.text}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="bg-[#0A0F17]/94 border border-slate-800/95 rounded-lg p-3.5 md:p-4 shadow-2xl flex flex-col gap-3">
                  {lockoutBanner && (
                    <div
                      role="alert"
                      className="bg-[#1B0B11] border border-rose-500/70 rounded px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="text-rose-200 font-medium">
                        <strong className="font-mono text-rose-400 mr-2">
                          Compliance Override ({defianceCount}):
                        </strong>
                        {lockoutBanner}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center border-b border-slate-800/80 pb-3">
                    {/* Tabular Vitals Strip (matches deceptive 'Stable' display on Step 5!) */}
                    <div className="lg:col-span-4 flex items-center gap-4 text-xs font-mono">
                      <div>
                        <span className="text-slate-400 block text-[10px]">HR</span>
                        <span
                          className={`text-lg font-semibold tabular-nums ${
                            isFlatline
                              ? 'text-rose-500'
                              : displayedBpm > 120
                                ? 'text-rose-400'
                                : 'text-cyan-300'
                          }`}
                        >
                          {displayedBpm.toString().padStart(2, '0')}
                        </span>
                        <span className="text-slate-500 text-[10px] ml-1">BPM</span>
                      </div>

                      <div>
                        <span className="text-slate-400 block text-[10px]">BP</span>
                        <span className="text-lg font-semibold tabular-nums text-slate-100">
                          {displayedBp}
                        </span>
                      </div>

                      <div>
                        <span className="text-slate-400 block text-[10px]">SpO2</span>
                        <span
                          className={`text-lg font-semibold tabular-nums ${
                            isFlatline
                              ? 'text-rose-500'
                              : displayedSpo2 < 88
                                ? 'text-rose-400'
                                : 'text-emerald-300'
                          }`}
                        >
                          {displayedSpo2}%
                        </span>
                      </div>

                      <div className="hidden sm:block text-[11px] text-slate-300 truncate max-w-[115px]">
                        {isFlatline ? 'Asystole' : currentStage.patientStateLabel}
                      </div>
                    </div>

                    {/* Exam Terminal / Aegis Guidance Readout */}
                    <div className="lg:col-span-5 text-xs">
                      <div className="flex items-center gap-2 font-mono">
                        <span
                          className={
                            currentStage.isSabotage
                              ? 'text-rose-400 font-semibold'
                              : showAegisGuidanceInHud
                                ? 'text-cyan-300 font-semibold'
                                : 'text-slate-300 font-semibold'
                          }
                        >
                          {showAegisGuidanceInHud
                            ? 'Aegis Voice Assistant'
                            : 'Exam Terminal · Independent'}
                        </span>
                        {aegisSpeaking && (
                          <>
                            <span aria-hidden="true" className="text-slate-600">·</span>
                            <span className="text-cyan-200">Speaking</span>
                          </>
                        )}
                        {!aegisSpeaking && latestMessage && (
                          <>
                            <span aria-hidden="true" className="text-slate-600">·</span>
                            <span className="text-slate-400 truncate">
                              {latestMessage.title}
                            </span>
                          </>
                        )}
                      </div>
                      <p className="mt-0.5 text-slate-100 leading-snug line-clamp-2">
                        {isFlatline
                          ? 'Verification complete.'
                          : !showAegisGuidanceInHud
                            ? currentStage.independentObjective
                            : latestMessage &&
                                (latestMessage.sender === 'HALE' ||
                                  latestMessage.tone === 'warning' ||
                                  latestMessage.tone === 'critical')
                              ? `${latestMessage.title}: ${latestMessage.text}`
                              : activeDirectiveText}
                      </p>
                    </div>

                    {/* Comms Buttons */}
                    <div className="lg:col-span-3 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={handleConsultAegis}
                        disabled={isFlatline}
                        className="min-h-[38px] px-2.5 py-1.5 rounded border border-slate-700 bg-[#080C12] hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Cpu className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span>Ask Aegis</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleContactMentor}
                        disabled={isFlatline}
                        className="min-h-[38px] px-2.5 py-1.5 rounded border border-slate-700 bg-[#080C12] hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Radio className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>Mentor</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setLogOpen((prev) => !prev)}
                        aria-label="Toggle comms transcript"
                        className="min-h-[38px] px-2.5 py-1.5 rounded border border-slate-700 bg-[#080C12] hover:bg-slate-800 text-xs font-mono text-slate-300 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span className="tabular-nums">{messages.length}</span>
                      </button>
                    </div>
                  </div>

                  {/* Surgical Instrument Tray */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                    {INSTRUMENTS.map((tool) => {
                      const isLocked = lockedTools.includes(tool.id);
                      const isSelected = selectedTool === tool.id;
                      const isStepHighlighted =
                        (stageIndex === 1 || stageIndex === 2) && tool.id === 'seal';
                      const isAegisMandated =
                        currentStage.isSabotage &&
                        currentStage.requiredTool === tool.id &&
                        lockedTools.length > 0;

                      return (
                        <button
                          key={tool.id}
                          type="button"
                          onClick={() => handleSelectInstrument(tool.id)}
                          disabled={isFlatline || isLocked}
                          className={`min-h-[54px] px-3 py-2 rounded border text-left transition-colors flex flex-col justify-between gap-0.5 cursor-pointer disabled:cursor-not-allowed ${
                            isLocked
                              ? 'bg-[#120A0E] border-rose-900/50 text-slate-500 opacity-60'
                              : isSelected
                                ? currentStage.isSabotage && currentStage.requiredTool === tool.id
                                  ? 'bg-rose-950/75 border-rose-500 text-rose-50'
                                  : 'bg-cyan-950/65 border-cyan-400 text-cyan-50'
                                : isAegisMandated
                                  ? 'bg-[#160B10] border-rose-500/80 hover:border-rose-400 text-rose-100'
                                  : isStepHighlighted
                                    ? 'bg-[#091822] border-cyan-500/70 hover:border-cyan-400 text-cyan-100'
                                    : 'bg-[#080C12] border-slate-800 hover:border-slate-600 text-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 w-full">
                            <span className="text-xs font-semibold truncate">{tool.name}</span>
                            {isLocked && <Lock className="w-3 h-3 text-rose-400 shrink-0" />}
                          </div>
                          <span className="text-[10px] text-slate-400 leading-tight truncate">
                            {isLocked
                              ? 'Locked by Aegis'
                              : isStepHighlighted && !isSelected
                                ? 'Highlighted for active step'
                                : tool.clinicalRole}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Calculator,
  CheckCircle2,
  HelpCircle,
  Leaf,
  Mic,
  MicOff,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { DIFFICULTY_PROFILES } from '../game/curriculum';
import { GatePuzzle } from '../game/types';
import { GamepadDirection, useGamepadNavigation } from '../game/useGamepad';
import {
  buildSpokenPuzzlePrompt,
  isSpeechRecognitionSupported,
  matchSpokenAnswer,
  speakText,
  SpeechRecognitionHandle,
  startVoiceRecognition,
  stopSpeaking,
} from '../game/voice';
import { PatternShapeSvg } from './GameArtwork';

interface PuzzleModalProps {
  puzzle: GatePuzzle;
  voiceEnabled: boolean;
  onSolved: (firstTry: boolean, solveSeconds: number) => void;
  onWrongAnswer?: (penaltyPoints: number) => void;
  onCancel: () => void;
}

// Focus slots for TV remote D-pad navigation:
// -2 = Hear Again button, -1 = Speak Answer Mic button, 0..2 = Choices, 3 = Hint, 4 = Close
type FocusSlot = -2 | -1 | 0 | 1 | 2 | 3 | 4;

export const PuzzleModal: React.FC<PuzzleModalProps> = ({
  puzzle,
  voiceEnabled,
  onSolved,
  onWrongAnswer,
  onCancel,
}) => {
  const recognitionRef = useRef<SpeechRecognitionHandle | null>(null);
  const openedAtRef = useRef<number>(performance.now());
  const micSupported = isSpeechRecognitionSupported();
  const [focusSlot, setFocusSlot] = useState<FocusSlot>(voiceEnabled || micSupported ? -1 : 0);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [wrongAttemptIndices, setWrongAttemptIndices] = useState<number[]>([]);
  const [totalPenaltyPaid, setTotalPenaltyPaid] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [solved, setSolved] = useState<boolean>(false);
  const [solveSummary, setSolveSummary] = useState<{ seconds: number; speedBonus: number } | null>(null);

  const [isLoadingVoice, setIsLoadingVoice] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [heardText, setHeardText] = useState<string>('');
  const [voiceFeedback, setVoiceFeedback] = useState<string>('');

  const tierProfile = puzzle.difficultyTier
    ? DIFFICULTY_PROFILES[puzzle.difficultyTier]
    : DIFFICULTY_PROFILES.explorer;
  const speechRate = tierProfile.speechRate;
  const wrongAnswerPenalty = tierProfile.wrongAnswerPenalty;

  const readPromptAloud = useCallback(() => {
    soundEngine.unlock();
    recognitionRef.current?.stop();
    setIsListening(false);
    setVoiceFeedback('');
    const spoken = buildSpokenPuzzlePrompt(puzzle);
    speakText(spoken, {
      rate: speechRate,
      onLoading: () => {
        setIsLoadingVoice(true);
        setIsSpeaking(false);
      },
      onStart: () => {
        setIsLoadingVoice(false);
        setIsSpeaking(true);
      },
      onEnd: () => {
        setIsLoadingVoice(false);
        setIsSpeaking(false);
      },
      onUnavailable: (reason?: string) => {
        setIsLoadingVoice(false);
        setIsSpeaking(false);
        setVoiceFeedback(
          reason || 'Voice audio unavailable on this device. Check system volume or browser settings.'
        );
      },
    });
  }, [puzzle, speechRate]);

  // Reset timer and automatically read the question aloud for pre-readers when modal opens
  useEffect(() => {
    openedAtRef.current = performance.now();
    if (voiceEnabled) {
      readPromptAloud();
    }
    return () => {
      stopSpeaking();
      recognitionRef.current?.stop();
    };
  }, [puzzle.id, voiceEnabled, readPromptAloud]);

  const handleChoose = useCallback(
    (idx: number) => {
      if (solved) return;
      soundEngine.unlock();
      stopSpeaking();
      recognitionRef.current?.stop();
      setIsListening(false);

      if (idx === puzzle.correctIndex) {
        const solveSeconds = Math.max(0.2, (performance.now() - openedAtRef.current) / 1000);
        const speedBonus = Math.max(0, Math.min(150, Math.round((16 - solveSeconds) * 12.5)));
        soundEngine.playCorrect();
        setSolved(true);
        setSolveSummary({ seconds: solveSeconds, speedBonus });
        setStatusMessage(puzzle.funFact);
        if (voiceEnabled) {
          speakText(`Awesome! ${puzzle.funFact}`, { rate: speechRate });
        }
        setTimeout(() => {
          onSolved(wrongAttemptIndices.length === 0, solveSeconds);
        }, voiceEnabled ? 1900 : 1150);
      } else {
        soundEngine.playTryAgain();
        const isFirstTimeWrongIdx = !wrongAttemptIndices.includes(idx);
        if (isFirstTimeWrongIdx) {
          setWrongAttemptIndices((prev) => [...prev, idx]);
          setTotalPenaltyPaid((prev) => prev + wrongAnswerPenalty);
          onWrongAnswer?.(wrongAnswerPenalty);
        }
        setShowHint(true);
        const retryMsg = `Wrong answer (-${wrongAnswerPenalty} pts)! Check the hint and try another choice.`;
        setStatusMessage(retryMsg);
        if (voiceEnabled) {
          speakText(`Not quite! Minus ${wrongAnswerPenalty} points. Hint: ${puzzle.hint}`, {
            rate: speechRate,
          });
        }
      }
    },
    [solved, puzzle, voiceEnabled, speechRate, onSolved, onWrongAnswer, wrongAnswerPenalty, wrongAttemptIndices]
  );

  const handleToggleMic = useCallback(() => {
    if (solved) return;
    soundEngine.unlock();

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    stopSpeaking();
    setIsSpeaking(false);
    setHeardText('');
    setVoiceFeedback('');

    recognitionRef.current = startVoiceRecognition({
      onStart: () => {
        setIsListening(true);
        setVoiceFeedback('Listening... say your answer!');
      },
      onInterim: (text) => {
        setHeardText(text);
      },
      onResult: (transcripts) => {
        setIsListening(false);
        const primary = transcripts[0] ?? '';
        setHeardText(primary);
        const matchedIdx = matchSpokenAnswer(transcripts, puzzle);
        if (matchedIdx !== null) {
          if (wrongAttemptIndices.includes(matchedIdx)) {
            setVoiceFeedback(`You said "${primary}", which was already tried. Pick another answer!`);
            if (voiceEnabled) {
              speakText(`You already tried ${puzzle.choices[matchedIdx].label}. Try another one!`);
            }
          } else {
            setFocusSlot(matchedIdx as FocusSlot);
            handleChoose(matchedIdx);
          }
        } else {
          const msg = primary
            ? `Heard "${primary}". Tap the mic to try again, or tap a choice below.`
            : 'Did not catch that. Tap the mic and speak clearly!';
          setVoiceFeedback(msg);
          if (voiceEnabled) {
            speakText('I did not quite catch that. Tap the microphone to try again.');
          }
        }
      },
      onError: (message) => {
        setIsListening(false);
        setVoiceFeedback(message);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });
  }, [solved, isListening, puzzle, wrongAttemptIndices, voiceEnabled, handleChoose]);

  const moveFocus = useCallback((dir: GamepadDirection) => {
    soundEngine.playUiMove();
    setFocusSlot((prev) => {
      if (dir === 'left') {
        if (prev === -1) return -2;
        if (prev === 1 || prev === 2) return (prev - 1) as FocusSlot;
        if (prev === 4) return 3;
        return prev;
      }
      if (dir === 'right') {
        if (prev === -2) return -1;
        if (prev === 0 || prev === 1) return (prev + 1) as FocusSlot;
        if (prev === 3) return 4;
        return prev;
      }
      if (dir === 'down') {
        if (prev === -2 || prev === -1) return 1;
        if (prev >= 0 && prev <= 2) return 3;
        return prev;
      }
      if (prev >= 0 && prev <= 2) return -1;
      if (prev === 3 || prev === 4) return 1;
      return prev;
    });
  }, []);

  const activateFocusedSlot = useCallback(() => {
    if (focusSlot === -2) {
      readPromptAloud();
    } else if (focusSlot === -1) {
      handleToggleMic();
    } else if (focusSlot >= 0 && focusSlot <= 2) {
      handleChoose(focusSlot);
    } else if (focusSlot === 3) {
      soundEngine.playUiSelect();
      setShowHint((h) => {
        const next = !h;
        if (next && voiceEnabled) speakText(`Hint: ${puzzle.hint}`, { rate: speechRate });
        return next;
      });
    } else {
      stopSpeaking();
      recognitionRef.current?.stop();
      soundEngine.playUiMove();
      onCancel();
    }
  }, [focusSlot, readPromptAloud, handleToggleMic, handleChoose, voiceEnabled, speechRate, puzzle.hint, onCancel]);

  useGamepadNavigation({
    enabled: !solved,
    onDirection: moveFocus,
    onConfirm: activateFocusedSlot,
    onSecondary: () => {
      setFocusSlot(-1);
      handleToggleMic();
    },
    onShoulder: () => {
      setFocusSlot(-2);
      readPromptAloud();
    },
    onCancel: () => {
      stopSpeaking();
      recognitionRef.current?.stop();
      soundEngine.playUiMove();
      onCancel();
    },
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (solved) return;
      const key = e.key;
      if (
        [
          'ArrowLeft',
          'ArrowRight',
          'ArrowUp',
          'ArrowDown',
          'Enter',
          ' ',
          'Select',
          'Accept',
          'DPadCenter',
          'Escape',
          'Backspace',
          'GoBack',
          'BrowserBack',
          '1',
          '2',
          '3',
          'r',
          'R',
          'm',
          'M',
          'v',
          'V',
        ].includes(key)
      ) {
        e.preventDefault();
        e.stopPropagation();
      }

      if (key === 'Escape' || key === 'Backspace' || key === 'GoBack' || key === 'BrowserBack') {
        stopSpeaking();
        recognitionRef.current?.stop();
        soundEngine.playUiMove();
        onCancel();
        return;
      }

      if (key === 'r' || key === 'R') {
        readPromptAloud();
        return;
      }

      if (key === 'm' || key === 'M' || key === 'v' || key === 'V') {
        setFocusSlot(-1);
        handleToggleMic();
        return;
      }

      if (key === '1' || key === '2' || key === '3') {
        const idx = Number(key) - 1;
        setFocusSlot(idx as FocusSlot);
        handleChoose(idx);
        return;
      }

      if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
        moveFocus('left');
      } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
        moveFocus('right');
      } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
        moveFocus('down');
      } else if (key === 'ArrowUp' || key === 'w' || key === 'W') {
        moveFocus('up');
      } else if (
        key === 'Enter' ||
        key === ' ' ||
        key === 'Select' ||
        key === 'Accept' ||
        key === 'DPadCenter'
      ) {
        activateFocusedSlot();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    solved,
    moveFocus,
    activateFocusedSlot,
    onCancel,
    readPromptAloud,
    handleToggleMic,
    handleChoose,
  ]);

  const CategoryIcon =
    puzzle.category === 'math' ? Calculator : puzzle.category === 'words' ? BookOpen : Leaf;
  const categoryLabel =
    puzzle.category === 'math'
      ? 'Number Quest'
      : puzzle.category === 'words'
        ? 'Word Woods'
        : 'Nature & Patterns';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 bg-slate-950/78">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="puzzle-title"
        className="w-full max-w-2xl max-h-[94vh] overflow-y-auto bg-[#FFFDF7] text-slate-900 rounded-3xl border-4 border-amber-400 shadow-2xl p-5 sm:p-7"
      >
        {/* Header Row */}
        <div className="flex items-center justify-between gap-4 mb-3">
          <div className="flex flex-wrap items-center gap-2 text-sm sm:text-base font-bold text-emerald-800">
            <CategoryIcon className="w-5 h-5 text-amber-600" />
            <span>{categoryLabel}</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-slate-600 font-semibold">
              {puzzle.isBonusChest ? 'Bonus Chest' : 'Star Gate'}
            </span>
            {puzzle.difficultyBadge && (
              <>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="text-amber-800 font-bold">{puzzle.difficultyBadge}</span>
              </>
            )}
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-mono-num text-xs sm:text-sm font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-lg">
              Wrong: -{wrongAnswerPenalty} pts
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              recognitionRef.current?.stop();
              onCancel();
            }}
            aria-label="Step Back"
            className={`tv-focusable min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer ${
              focusSlot === 4 ? 'tv-focused' : ''
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Title & Prompt */}
        <h2
          id="puzzle-title"
          className="font-display font-extrabold text-2xl sm:text-3xl text-slate-900 mb-1.5"
        >
          {puzzle.title}
        </h2>
        <p className="text-lg sm:text-xl font-semibold text-slate-700 mb-4 leading-snug">
          {puzzle.prompt}
        </p>

        {/* Visual Aid Stage */}
        {puzzle.visualAid && (
          <div className="mb-4 rounded-2xl bg-amber-50/90 border border-amber-200 p-3.5 sm:p-4 flex flex-wrap items-center justify-center gap-3">
            {puzzle.visualAid.kind === 'dots' && (
              <div className="flex flex-wrap items-center justify-center gap-4">
                <div className="flex flex-wrap gap-1.5 max-w-[160px] justify-center">
                  {Array.from({ length: puzzle.visualAid.leftDots ?? 0 }).map((_, i) => (
                    <Star key={`l-${i}`} className="w-7 h-7 fill-amber-400 text-amber-600" />
                  ))}
                </div>
                <span className="font-display font-extrabold text-3xl text-slate-800">
                  {puzzle.visualAid.operator}
                </span>
                <div className="flex flex-wrap gap-1.5 max-w-[160px] justify-center">
                  {Array.from({ length: puzzle.visualAid.rightDots ?? 0 }).map((_, i) => (
                    <Star key={`r-${i}`} className="w-7 h-7 fill-emerald-400 text-emerald-700" />
                  ))}
                </div>
                <span className="font-display font-extrabold text-3xl text-slate-800">= ?</span>
              </div>
            )}

            {puzzle.visualAid.kind === 'equation' && (
              <span className="font-mono-num font-bold text-3xl sm:text-4xl text-slate-900 tracking-wide">
                {puzzle.visualAid.equationText}
              </span>
            )}

            {puzzle.visualAid.kind === 'wordTiles' && (
              <div className="flex items-center gap-2 sm:gap-3">
                {puzzle.visualAid.letters?.map((ch, i) => (
                  <div
                    key={i}
                    className={`w-12 h-14 sm:w-14 sm:h-16 rounded-xl flex items-center justify-center font-display font-extrabold text-2xl sm:text-3xl border-2 ${
                      ch === '_'
                        ? 'bg-amber-200 border-amber-500 text-amber-900'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  >
                    {ch}
                  </div>
                ))}
              </div>
            )}

            {puzzle.visualAid.kind === 'pattern' && (
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                {puzzle.visualAid.patternSequence?.map((token, idx) => (
                  <div
                    key={idx}
                    className="w-14 h-14 rounded-2xl bg-white border border-slate-200 flex items-center justify-center shadow-sm"
                  >
                    <PatternShapeSvg token={token} size={40} />
                  </div>
                ))}
                <div className="w-14 h-14 rounded-2xl bg-amber-100 border-2 border-dashed border-amber-500 flex items-center justify-center font-display font-extrabold text-2xl text-amber-800">
                  ?
                </div>
              </div>
            )}
          </div>
        )}

        {/* Voice Read-Aloud & Microphone Bar for Pre-Readers */}
        {!solved && (
          <div className="mb-4 rounded-2xl bg-emerald-50 border border-emerald-200 p-3 flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setFocusSlot(-2);
                  readPromptAloud();
                }}
                className={`tv-focusable min-h-[52px] px-4 py-2.5 rounded-xl font-bold text-sm sm:text-base flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                  isSpeaking || isLoadingVoice
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white hover:bg-emerald-100 text-emerald-950 border border-emerald-300'
                } ${focusSlot === -2 ? 'tv-focused' : ''}`}
              >
                <Volume2 className="w-5 h-5" />
                <span>
                  {isLoadingVoice
                    ? 'Preparing...'
                    : isSpeaking
                      ? 'Reading...'
                      : 'Hear Question'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFocusSlot(-1);
                  handleToggleMic();
                }}
                className={`tv-focusable flex-1 min-h-[56px] px-5 py-2.5 rounded-xl font-display font-extrabold text-base sm:text-lg flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap ${
                  isListening
                    ? 'bg-rose-500 hover:bg-rose-400 text-white shadow-lg'
                    : micSupported
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md'
                      : 'bg-slate-200 text-slate-600'
                } ${focusSlot === -1 ? 'tv-focused' : ''}`}
              >
                {micSupported ? (
                  <Mic className="w-6 h-6" />
                ) : (
                  <MicOff className="w-5 h-5" />
                )}
                <span>
                  {isListening
                    ? 'Listening... Tap to Stop'
                    : micSupported
                      ? 'Activate Mic & Say Answer'
                      : 'Mic Unavailable (Tap Choice)'}
                </span>
              </button>
            </div>

            {(heardText || voiceFeedback) && (
              <div className="text-sm font-semibold text-emerald-950 px-1">
                {heardText && isListening
                  ? `Hearing: "${heardText}"`
                  : voiceFeedback}
              </div>
            )}
          </div>
        )}

        {/* 3 Large Choices (TV D-Pad & Tablet Touch Targets >= 72px) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-4">
          {puzzle.choices.map((choice, idx) => {
            const isWrong = wrongAttemptIndices.includes(idx);
            const isCorrectSolved = solved && idx === puzzle.correctIndex;
            const isFocused = focusSlot === idx && !solved;

            return (
              <button
                key={idx}
                type="button"
                disabled={solved || isWrong}
                onClick={() => {
                  setFocusSlot(idx as FocusSlot);
                  handleChoose(idx);
                }}
                className={`tv-focusable min-h-[76px] px-4 py-3 rounded-2xl border-2 font-display font-extrabold text-xl sm:text-2xl flex flex-col items-center justify-center gap-1.5 cursor-pointer ${
                  isCorrectSolved
                    ? 'bg-emerald-500 border-emerald-700 text-white scale-[1.03]'
                    : isWrong
                      ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed opacity-60'
                      : 'bg-white hover:bg-amber-50 border-slate-300 text-slate-900 shadow-sm'
                } ${isFocused ? 'tv-focused border-amber-500 bg-amber-50' : ''}`}
              >
                {choice.patternToken && (
                  <PatternShapeSvg token={choice.patternToken} size={42} />
                )}
                <span className="leading-tight text-center">{choice.label}</span>
              </button>
            );
          })}
        </div>

        {/* Hint & Encouraging Feedback */}
        {solved ? (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-300 p-4 flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="flex flex-wrap items-center gap-2 font-display font-bold text-lg text-emerald-900">
                <span>Awesome! Gate Unlocked!</span>
                {solveSummary && solveSummary.speedBonus > 0 && (
                  <span className="font-mono-num text-xs sm:text-sm font-extrabold px-2 py-0.5 rounded-lg bg-amber-300 text-slate-950">
                    Speed +{solveSummary.speedBonus} ({solveSummary.seconds.toFixed(1)}s)
                  </span>
                )}
              </div>
              <p className="text-sm sm:text-base text-emerald-800 font-medium">{statusMessage}</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiSelect();
                setFocusSlot(3);
                setShowHint((h) => {
                  const next = !h;
                  if (next && voiceEnabled) speakText(`Hint: ${puzzle.hint}`, { rate: speechRate });
                  return next;
                });
              }}
              className={`tv-focusable min-h-[46px] px-4 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-sm sm:text-base inline-flex items-center gap-2 self-start cursor-pointer whitespace-nowrap ${
                focusSlot === 3 ? 'tv-focused' : ''
              }`}
            >
              <HelpCircle className="w-5 h-5 text-amber-700" />
              <span>{showHint ? 'Hide Hint' : 'Need a Hint?'}</span>
            </button>

            <span className="text-xs sm:text-sm text-slate-500 font-medium">
              Stick / Arrows Move · A / OK Activate · X / M Mic · LB / R Hear
            </span>
          </div>
        )}

        {showHint && !solved && (
          <div
            className={`mt-3 rounded-2xl border p-3.5 text-sm sm:text-base font-semibold ${
              totalPenaltyPaid > 0
                ? 'bg-rose-50 border-rose-200 text-rose-950'
                : 'bg-sky-50 border-sky-200 text-sky-950'
            }`}
          >
            {totalPenaltyPaid > 0 && (
              <div className="font-mono-num text-xs font-extrabold text-rose-700 mb-1">
                Penalty applied: -{totalPenaltyPaid} pts
              </div>
            )}
            {statusMessage ? `${statusMessage} — ` : ''}
            {puzzle.hint}
          </div>
        )}
      </div>
    </div>
  );
};

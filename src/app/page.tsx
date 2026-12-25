"use client";

import { useCallback, useState } from "react";
import { McqPanel } from "@/components/McqPanel";
import { TeacherStage } from "@/components/TeacherStage";
import { MCQ_QUESTIONS } from "@/data/questions";
import { useTeacherSpeech } from "@/hooks/useTeacherSpeech";
import type { CharacterState } from "@/types/teacher";

export default function HomePage() {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [isResolved, setIsResolved] = useState(false);
  const [isQuizFinished, setIsQuizFinished] = useState(false);
  const [characterState, setCharacterState] =
    useState<CharacterState>("explaining");
  const [dialogue, setDialogue] = useState<string>(MCQ_QUESTIONS[0].introLine);

  const { speak, stop, isSpeaking, isMuted, toggleMute } = useTeacherSpeech();

  const currentQuestion = MCQ_QUESTIONS[questionIndex];

  const handleReadQuestion = useCallback(() => {
    const text = `${currentQuestion.question}`;
    setCharacterState("explaining");
    setDialogue(currentQuestion.question);
    speak(text);
  }, [currentQuestion, speak]);

  const handleReplayVoice = useCallback(() => {
    speak(dialogue);
  }, [dialogue, speak]);

  const handleSelectOption = useCallback(
    (optionIdx: number) => {
      if (isResolved || isQuizFinished) return;

      setSelectedOption(optionIdx);

      if (optionIdx === currentQuestion.correctIndex) {
        setIsResolved(true);
        if (wrongAttempts === 0) {
          setScore((prev) => prev + 1);
        }
        setCharacterState("happy");
        setDialogue(currentQuestion.happyLine);
        speak(currentQuestion.happyLine);
        return;
      }

      const nextWrongAttempts = wrongAttempts + 1;
      setWrongAttempts(nextWrongAttempts);

      if (nextWrongAttempts === 1) {
        // 1st wrong answer -> Angry (गुस्सा)
        setCharacterState("angry");
        setDialogue(currentQuestion.angryLine);
        speak(currentQuestion.angryLine);
      } else {
        // 2nd wrong answer -> Upset (नाराज़) + reveal explanation
        setIsResolved(true);
        setCharacterState("upset");
        const fullLine = `${currentQuestion.upsetLine} ${currentQuestion.explanation}`;
        setDialogue(fullLine);
        speak(fullLine);
      }
    },
    [currentQuestion, isQuizFinished, isResolved, speak, wrongAttempts]
  );

  const handleNext = useCallback(() => {
    stop();
    if (questionIndex + 1 >= MCQ_QUESTIONS.length) {
      setIsQuizFinished(true);
      setCharacterState("celebrating");
      const summaryLine = `बहुत बढ़िया! आपने ${MCQ_QUESTIONS.length} में से ${score} सवाल पहली बार में सही किए।`;
      setDialogue(summaryLine);
      speak(summaryLine);
      return;
    }

    const nextIdx = questionIndex + 1;
    const nextQ = MCQ_QUESTIONS[nextIdx];
    setQuestionIndex(nextIdx);
    setSelectedOption(null);
    setWrongAttempts(0);
    setIsResolved(false);
    setCharacterState("explaining");
    setDialogue(nextQ.introLine);
    speak(`${nextQ.introLine} ${nextQ.question}`);
  }, [questionIndex, score, speak, stop]);

  const handleRestart = useCallback(() => {
    stop();
    const firstQ = MCQ_QUESTIONS[0];
    setQuestionIndex(0);
    setScore(0);
    setSelectedOption(null);
    setWrongAttempts(0);
    setIsResolved(false);
    setIsQuizFinished(false);
    setCharacterState("explaining");
    setDialogue(firstQ.introLine);
    speak(`${firstQ.introLine} ${firstQ.question}`);
  }, [speak, stop]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-lg text-white shadow-xs">
              🎓
            </span>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                Teacher App
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500">
                इंटरैक्टिव MCQ और एनिमेटेड टीचर
              </p>
            </div>
          </div>

          <span className="rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600">
            Zero-Token Mode ⚡
          </span>
        </div>
      </header>

      {/* Responsive Split Layout:
          Mobile: Teacher on TOP (order-1), MCQ BELOW (order-2)
          Desktop (lg+): MCQ on LEFT (lg:order-1), Teacher on RIGHT (lg:order-2) */}
      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-8">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-7 items-stretch">
          <div className="order-1 lg:order-2 lg:col-span-5 flex flex-col">
            <TeacherStage
              state={characterState}
              dialogue={dialogue}
              isSpeaking={isSpeaking}
              isMuted={isMuted}
              onReplayVoice={handleReplayVoice}
              onToggleMute={toggleMute}
            />
          </div>

          <div className="order-2 lg:order-1 lg:col-span-7 flex flex-col">
            <McqPanel
              question={currentQuestion}
              questionIndex={questionIndex}
              totalQuestions={MCQ_QUESTIONS.length}
              score={score}
              selectedOption={selectedOption}
              wrongAttempts={wrongAttempts}
              isResolved={isResolved}
              isQuizFinished={isQuizFinished}
              onSelectOption={handleSelectOption}
              onNext={handleNext}
              onRestart={handleRestart}
              onReadQuestion={handleReadQuestion}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

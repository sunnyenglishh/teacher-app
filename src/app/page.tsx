"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  const [isSolved, setIsSolved] = useState(false);
  const [showDemoProps, setShowDemoProps] = useState(false);
  const [autoNextSeconds, setAutoNextSeconds] = useState<number | null>(null);
  const [isQuizFinished, setIsQuizFinished] = useState(false);
  const [characterState, setCharacterState] =
    useState<CharacterState>("explaining");
  const [dialogue, setDialogue] = useState<string>(MCQ_QUESTIONS[0].introLine);

  const teachTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { speak, stop, isSpeaking, isMuted, toggleMute } = useTeacherSpeech();

  const currentQuestion = MCQ_QUESTIONS[questionIndex];

  const clearTimers = useCallback(() => {
    if (teachTimerRef.current) {
      clearTimeout(teachTimerRef.current);
      teachTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const handleNext = useCallback(() => {
    clearTimers();
    stop();
    setAutoNextSeconds(null);

    if (questionIndex + 1 >= MCQ_QUESTIONS.length) {
      setIsQuizFinished(true);
      setShowDemoProps(true);
      setCharacterState("celebrating");
      const summaryLine = `शाबाश चैंपियन! आपने ${MCQ_QUESTIONS.length} में से ${score} सवाल सही किए!`;
      setDialogue(summaryLine);
      speak(summaryLine);
      return;
    }

    const nextIdx = questionIndex + 1;
    const nextQ = MCQ_QUESTIONS[nextIdx];
    setQuestionIndex(nextIdx);
    setSelectedOption(null);
    setWrongAttempts(0);
    setIsSolved(false);
    setShowDemoProps(false);
    setCharacterState("explaining");
    setDialogue(nextQ.introLine);
    speak(`${nextQ.introLine} ${nextQ.question}`);
  }, [clearTimers, questionIndex, score, speak, stop]);

  // Auto-advance countdown for kids after solving a question
  useEffect(() => {
    if (autoNextSeconds === null) return;
    if (autoNextSeconds <= 0) {
      const id = setTimeout(() => handleNext(), 0);
      return () => clearTimeout(id);
    }
    const timer = setTimeout(() => {
      setAutoNextSeconds((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [autoNextSeconds, handleNext]);

  const handleReadQuestion = useCallback(() => {
    clearTimers();
    setCharacterState("explaining");
    setDialogue(currentQuestion.question);
    speak(currentQuestion.question);
  }, [clearTimers, currentQuestion, speak]);

  const handleReplayVoice = useCallback(() => {
    speak(dialogue);
  }, [dialogue, speak]);

  const handleSelectOption = useCallback(
    (optionIdx: number) => {
      if (isSolved || isQuizFinished) return;
      clearTimers();
      setSelectedOption(optionIdx);

      if (optionIdx === currentQuestion.correctIndex) {
        setIsSolved(true);
        setShowDemoProps(true);
        if (wrongAttempts === 0) {
          setScore((prev) => prev + 1);
        }
        setCharacterState("happy");
        setDialogue(currentQuestion.happyLine);
        speak(currentQuestion.happyLine);
        setAutoNextSeconds(4);
        return;
      }

      // Wrong answer: Teacher walks closer angrily, then steps to Blackboard + Balloons to explain!
      setWrongAttempts((prev) => prev + 1);
      setCharacterState("angry");
      setDialogue(currentQuestion.angryLine);
      speak(currentQuestion.angryLine);

      teachTimerRef.current = setTimeout(() => {
        setCharacterState("teaching");
        setShowDemoProps(true);
        setDialogue(currentQuestion.teachingLine);
        speak(currentQuestion.teachingLine);
      }, 2400);
    },
    [clearTimers, currentQuestion, isQuizFinished, isSolved, speak, wrongAttempts]
  );

  const handleRestart = useCallback(() => {
    clearTimers();
    stop();
    const firstQ = MCQ_QUESTIONS[0];
    setQuestionIndex(0);
    setScore(0);
    setSelectedOption(null);
    setWrongAttempts(0);
    setIsSolved(false);
    setShowDemoProps(false);
    setAutoNextSeconds(null);
    setIsQuizFinished(false);
    setCharacterState("explaining");
    setDialogue(firstQ.introLine);
    speak(`${firstQ.introLine} ${firstQ.question}`);
  }, [clearTimers, speak, stop]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-indigo-50/40 to-amber-50 text-slate-900">
      {/* Compact Header */}
      <header className="border-b border-indigo-100 bg-white/85 backdrop-blur-xs sticky top-0 z-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-3 py-2 sm:px-5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-base text-white shadow-xs">
              🎓
            </span>
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900">
              Teacher App <span className="text-indigo-600">3D</span>
            </h1>
          </div>
          <span className="rounded-full bg-amber-100 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
            बच्चों का 3D क्लासरूम 🎈
          </span>
        </div>
      </header>

      {/* Responsive Split Layout:
          Mobile (< md): 3D Teacher Classroom TOP, MCQ BELOW
          Tablet/Desktop (md+): MCQ LEFT (col-span-6), 3D Teacher Classroom RIGHT (col-span-6) */}
      <main className="mx-auto max-w-6xl px-3 py-3 sm:px-5 sm:py-5">
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12 md:gap-5 items-stretch">
          <div className="order-1 md:order-2 md:col-span-6 flex flex-col">
            <TeacherStage
              state={characterState}
              dialogue={dialogue}
              isSpeaking={isSpeaking}
              isMuted={isMuted}
              visualDemo={currentQuestion.visualDemo}
              showDemoProps={showDemoProps}
              onReplayVoice={handleReplayVoice}
              onToggleMute={toggleMute}
            />
          </div>

          <div className="order-2 md:order-1 md:col-span-6 flex flex-col">
            <McqPanel
              question={currentQuestion}
              questionIndex={questionIndex}
              totalQuestions={MCQ_QUESTIONS.length}
              score={score}
              selectedOption={selectedOption}
              wrongAttempts={wrongAttempts}
              isSolved={isSolved}
              autoNextSeconds={autoNextSeconds}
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

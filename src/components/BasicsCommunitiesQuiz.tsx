import { useEffect, useState } from 'react';
import { Award, CheckCircle2, LogOut, RotateCcw, Users, BookOpen, XCircle } from 'lucide-react';
import { BASICS_COMMUNITIES_QUESTIONS } from '../data/basicsCommunitiesQuiz';
import {
  computeQuizSummary,
  getQuestionsForTopic,
  isAnswerCorrect,
  type QuizTopicFilter,
} from '../utils/quizEngine';

interface BasicsCommunitiesQuizProps {
  uid: string;
  userName: string;
  userEmail: string;
  onSignOut: () => void;
}

interface StoredBestScore {
  bestPercentage: number;
  lastPercentage: number;
  attempts: number;
}

function getStorageKey(uid: string): string {
  return `bookpage_quiz_stats_${uid}`;
}

export function BasicsCommunitiesQuiz({
  uid,
  userName,
  userEmail,
  onSignOut,
}: BasicsCommunitiesQuizProps) {
  const [topic, setTopic] = useState<QuizTopicFilter>('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [isCompleted, setIsCompleted] = useState(false);
  const [stats, setStats] = useState<StoredBestScore | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(getStorageKey(uid));
      if (raw) {
        setStats(JSON.parse(raw) as StoredBestScore);
      }
    } catch {
      // Ignore storage errors
    }
  }, [uid]);

  const questions = getQuestionsForTopic(BASICS_COMMUNITIES_QUESTIONS, topic);
  const currentQuestion = questions[currentIndex];
  const selectedAnswer = currentQuestion ? answers[currentQuestion.id] : undefined;
  const hasAnsweredCurrent = selectedAnswer !== undefined;
  const summary = computeQuizSummary(questions, answers);

  const handleSelectTopic = (nextTopic: QuizTopicFilter) => {
    setTopic(nextTopic);
    setCurrentIndex(0);
    setAnswers({});
    setIsCompleted(false);
  };

  const handleChooseOption = (optionIndex: number) => {
    if (!currentQuestion || hasAnsweredCurrent) {
      return;
    }
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: optionIndex,
    }));
  };

  const handleNext = () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((prev) => prev + 1);
      return;
    }

    setIsCompleted(true);
    const nextStats: StoredBestScore = {
      bestPercentage: Math.max(stats?.bestPercentage ?? 0, summary.percentage),
      lastPercentage: summary.percentage,
      attempts: (stats?.attempts ?? 0) + 1,
    };
    setStats(nextStats);
    try {
      localStorage.setItem(getStorageKey(uid), JSON.stringify(nextStats));
    } catch {
      // Ignore storage errors
    }
  };

  const handleRetake = () => {
    setCurrentIndex(0);
    setAnswers({});
    setIsCompleted(false);
  };

  return (
    <main className="min-h-dvh w-full bg-neutral-50 p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <header className="bg-white border border-neutral-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-3xl leading-none" aria-hidden="true">📖</span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-semibold text-neutral-900">
                  Basics & Communities Quiz
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Approved
                </span>
              </div>
              <p className="text-xs text-neutral-600">
                Signed in as {userName} ({userEmail})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-300 bg-white text-neutral-800 text-sm font-medium hover:bg-neutral-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Quiz topics">
            {([
              { id: 'all', label: 'All Topics (10)' },
              { id: 'basics', label: 'Basics (5)' },
              { id: 'communities', label: 'Communities (5)' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={topic === item.id}
                onClick={() => handleSelectTopic(item.id)}
                className={`px-3.5 py-1.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  topic === item.id
                    ? 'bg-neutral-900 text-white'
                    : 'bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {stats && (
            <div className="text-xs text-neutral-600 bg-white border border-neutral-200 rounded-xl px-3 py-1.5">
              Best Score: <span className="font-semibold text-neutral-900">{stats.bestPercentage}%</span>
              {' · '}
              Attempts: <span className="font-semibold text-neutral-900">{stats.attempts}</span>
            </div>
          )}
        </div>

        {!isCompleted && currentQuestion ? (
          <section
            aria-label="Quiz question"
            className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-5 shadow-xs"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-neutral-500">
                <span className="inline-flex items-center gap-1.5 font-medium text-neutral-700 capitalize">
                  {currentQuestion.category === 'basics' ? (
                    <BookOpen className="w-3.5 h-3.5 text-red-600" />
                  ) : (
                    <Users className="w-3.5 h-3.5 text-red-600" />
                  )}
                  {currentQuestion.category}
                </span>
                <span>
                  Question {currentIndex + 1} of {questions.length}
                </span>
              </div>
              <div className="h-2 w-full bg-neutral-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-red-600 transition-all duration-300"
                  style={{
                    width: `${Math.round(((currentIndex + (hasAnsweredCurrent ? 1 : 0)) / questions.length) * 100)}%`,
                  }}
                />
              </div>
            </div>

            <h2 className="text-lg font-semibold text-neutral-900 leading-snug">
              {currentQuestion.prompt}
            </h2>

            <div className="space-y-2.5">
              {currentQuestion.options.map((option, idx) => {
                const isSelected = selectedAnswer === idx;
                const isRightOption = idx === currentQuestion.correctIndex;

                let btnStyle =
                  'border-neutral-200 bg-white text-neutral-800 hover:border-neutral-400 hover:bg-neutral-50';

                if (hasAnsweredCurrent) {
                  if (isRightOption) {
                    btnStyle = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                  } else if (isSelected) {
                    btnStyle = 'border-red-500 bg-red-50 text-red-900';
                  } else {
                    btnStyle = 'border-neutral-200 bg-neutral-50 text-neutral-500';
                  }
                }

                return (
                  <button
                    key={option}
                    type="button"
                    disabled={hasAnsweredCurrent}
                    onClick={() => handleChooseOption(idx)}
                    className={`w-full text-left px-4 py-3 rounded-xl border text-sm font-medium flex items-center justify-between gap-3 transition-colors ${
                      hasAnsweredCurrent ? 'cursor-default' : 'cursor-pointer'
                    } ${btnStyle}`}
                  >
                    <span className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-lg border border-current/25 flex items-center justify-center text-xs font-semibold shrink-0">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span>{option}</span>
                    </span>
                    {hasAnsweredCurrent && isRightOption && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    {hasAnsweredCurrent && isSelected && !isRightOption && (
                      <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {hasAnsweredCurrent && (
              <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-neutral-900">
                    {isAnswerCorrect(currentQuestion, selectedAnswer) ? 'Correct' : 'Not quite'}
                  </p>
                  <p className="text-xs text-neutral-600">{currentQuestion.explanation}</p>
                </div>
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-4 py-2 rounded-xl bg-neutral-900 text-white text-sm font-medium hover:bg-neutral-800 transition-colors shrink-0 cursor-pointer"
                >
                  {currentIndex + 1 < questions.length ? 'Next Question' : 'See Results'}
                </button>
              </div>
            )}
          </section>
        ) : (
          <section
            aria-label="Quiz results"
            className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-6 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-100 pb-5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                  <Award className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-neutral-900">
                    Quiz Complete: {summary.percentage}%
                  </h2>
                  <p className="text-sm text-neutral-600">
                    You answered {summary.totalCorrect} out of {summary.totalQuestions} questions correctly.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRetake}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-900 text-white text-sm font-medium hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Retake Quiz
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {summary.byCategory.basics.total > 0 && (
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                  <p className="text-xs font-medium text-neutral-500">Basics</p>
                  <p className="text-lg font-semibold text-neutral-900 mt-0.5">
                    {summary.byCategory.basics.correct} / {summary.byCategory.basics.total}
                  </p>
                </div>
              )}
              {summary.byCategory.communities.total > 0 && (
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                  <p className="text-xs font-medium text-neutral-500">Communities</p>
                  <p className="text-lg font-semibold text-neutral-900 mt-0.5">
                    {summary.byCategory.communities.correct} / {summary.byCategory.communities.total}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-neutral-900">Answer Review</h3>
              <div className="space-y-2.5">
                {questions.map((q, index) => {
                  const chosen = answers[q.id];
                  const correct = isAnswerCorrect(q, chosen);
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-neutral-200 p-4 space-y-1.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-neutral-900">
                          {index + 1}. {q.prompt}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full font-medium shrink-0 ${
                            correct
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {correct ? 'Correct' : 'Missed'}
                        </span>
                      </div>
                      <p className="text-neutral-600">
                        Correct answer: <span className="font-medium text-neutral-800">{q.options[q.correctIndex]}</span>
                      </p>
                      <p className="text-neutral-500">{q.explanation}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

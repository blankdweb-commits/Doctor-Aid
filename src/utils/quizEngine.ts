import type { QuizCategory, QuizQuestion } from '../data/basicsCommunitiesQuiz';

export type QuizTopicFilter = 'all' | QuizCategory;

export interface CategoryScore {
  correct: number;
  total: number;
}

export interface QuizSummary {
  totalCorrect: number;
  totalQuestions: number;
  percentage: number;
  byCategory: Record<QuizCategory, CategoryScore>;
}

export function getQuestionsForTopic(
  questions: QuizQuestion[],
  topic: QuizTopicFilter,
): QuizQuestion[] {
  if (topic === 'all') {
    return questions;
  }
  return questions.filter((q) => q.category === topic);
}

export function isAnswerCorrect(question: QuizQuestion, selectedIndex: number | undefined): boolean {
  if (selectedIndex === undefined) {
    return false;
  }
  return selectedIndex === question.correctIndex;
}

export function computeQuizSummary(
  questions: QuizQuestion[],
  answers: Record<string, number>,
): QuizSummary {
  const byCategory: Record<QuizCategory, CategoryScore> = {
    basics: { correct: 0, total: 0 },
    communities: { correct: 0, total: 0 },
  };

  let totalCorrect = 0;

  for (const question of questions) {
    byCategory[question.category].total += 1;
    if (isAnswerCorrect(question, answers[question.id])) {
      totalCorrect += 1;
      byCategory[question.category].correct += 1;
    }
  }

  const totalQuestions = questions.length;
  const percentage = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

  return {
    totalCorrect,
    totalQuestions,
    percentage,
    byCategory,
  };
}

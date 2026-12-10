import test from 'node:test';
import assert from 'node:assert/strict';
import { BASICS_COMMUNITIES_QUESTIONS } from '../data/basicsCommunitiesQuiz';
import { computeQuizSummary, getQuestionsForTopic, isAnswerCorrect } from './quizEngine';

test('topic filter returns all, basics, or communities questions', () => {
  const all = getQuestionsForTopic(BASICS_COMMUNITIES_QUESTIONS, 'all');
  const basics = getQuestionsForTopic(BASICS_COMMUNITIES_QUESTIONS, 'basics');
  const communities = getQuestionsForTopic(BASICS_COMMUNITIES_QUESTIONS, 'communities');

  assert.equal(all.length, 10);
  assert.equal(basics.length, 5);
  assert.equal(communities.length, 5);
  assert.ok(basics.every((q) => q.category === 'basics'));
  assert.ok(communities.every((q) => q.category === 'communities'));
});

test('isAnswerCorrect evaluates selected option accurately', () => {
  const q = BASICS_COMMUNITIES_QUESTIONS[0];
  assert.equal(isAnswerCorrect(q, q.correctIndex), true);
  assert.equal(isAnswerCorrect(q, (q.correctIndex + 1) % q.options.length), false);
  assert.equal(isAnswerCorrect(q, undefined), false);
});

test('computeQuizSummary computes overall and per-category scores', () => {
  const answers: Record<string, number> = {};
  for (const q of BASICS_COMMUNITIES_QUESTIONS) {
    // Answer all basics correctly, and first 2 communities correctly
    if (q.category === 'basics') {
      answers[q.id] = q.correctIndex;
    } else if (q.id === 'comm-1' || q.id === 'comm-2') {
      answers[q.id] = q.correctIndex;
    } else {
      answers[q.id] = (q.correctIndex + 1) % q.options.length;
    }
  }

  const summary = computeQuizSummary(BASICS_COMMUNITIES_QUESTIONS, answers);
  assert.equal(summary.totalCorrect, 7);
  assert.equal(summary.totalQuestions, 10);
  assert.equal(summary.percentage, 70);
  assert.deepEqual(summary.byCategory.basics, { correct: 5, total: 5 });
  assert.deepEqual(summary.byCategory.communities, { correct: 2, total: 5 });
});

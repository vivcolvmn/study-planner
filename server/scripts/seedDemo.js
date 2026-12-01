import { pool } from '../src/config/db.js';
import { addDays } from '../src/domain/dates.js';
import { authService } from '../src/services/authService.js';
import { planService } from '../src/services/planService.js';
import { subjectService } from '../src/services/subjectService.js';
import { outcomeService } from '../src/services/outcomeService.js';
import { resourceService } from '../src/services/resourceService.js';
import { taskService } from '../src/services/taskService.js';
import { availabilityService } from '../src/services/availabilityService.js';
import { sessionService } from '../src/services/sessionService.js';
import { progressService } from '../src/services/progressService.js';
import { questionRepository } from '../src/repositories/questionRepository.js';

// Creates (or resets) one demo learner with a realistic plan. Everything goes through the same
// services the API uses, so it obeys the same rules. Dates are relative to the day you run it.
// Only the demo learner is touched. Running it again resets just that account.

const pad = (n) => String(n).padStart(2, '0');
const now = new Date();
const TODAY = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const day = (offset) => addDays(TODAY, offset);

const DEMO = {
  email: process.env.DEMO_EMAIL ?? 'demo@studyplanner.test',
  password: process.env.DEMO_PASSWORD ?? 'StudyDemo2026!',
  displayName: 'Demo Learner',
};

let userId = null;

const outcome = (subject, description, priority, targetDate) =>
  outcomeService.create(userId, subject.id, { description, priority, targetDate });

const resource = (subject, fields) =>
  resourceService.create(userId, subject.id, {
    url: null, notes: null, estimatedMinutes: null, outcomeId: null, ...fields,
  });

const task = (subject, fields) =>
  taskService.create(userId, subject.id, {
    notes: null, deadline: null, status: 'not_started', outcomeId: null, parentTaskId: null, resourceIds: [], ...fields,
  });

// A session in the past: one the learner added themselves, then marked done (or left missed).
async function pastSession(plan, offset, startTime, durationMinutes, forTask, status) {
  const { session } = await sessionService.create(userId, plan.id, {
    date: day(offset), startTime, durationMinutes, taskIds: [forTask.id], notes: forTask.title,
  });
  if (status !== 'not_started') await sessionService.update(userId, session.id, { status });
}

async function main() {
  console.log(`Seeding the demo learner (today is ${TODAY})...`);
  await pool.query('DELETE FROM users WHERE lower(email) = lower($1)', [DEMO.email]);
  const user = await authService.register(DEMO);
  userId = user.id;

  const plan = await planService.create(userId, {
    title: 'Fall Finals',
    description: 'Biology quiz, history essay and a statistics problem set.',
    startDate: day(-7),
    endDate: day(24),
    status: 'active',
  });

  // ---- Biology ----
  const bio = await subjectService.create(userId, plan.id, {
    name: 'Biology', description: 'Cell energy: respiration and photosynthesis.', color: '#2f855a',
  });
  const respiration = await outcome(bio, 'Explain the stages of cellular respiration', 1, day(10));
  const photosynthesis = await outcome(bio, 'Describe how photosynthesis stores energy', 2, day(17));

  const bioReading = await resource(bio, { type: 'reading', title: 'Textbook chapter 9: Cellular respiration', url: 'https://example.com/textbook/chapter-9', estimatedMinutes: 40, outcomeId: respiration.id });
  await resource(bio, { type: 'video', title: 'Cellular respiration overview', url: 'https://example.com/videos/respiration', estimatedMinutes: 20, outcomeId: respiration.id });
  const bioProblems = await resource(bio, { type: 'exercise', title: 'End-of-chapter problems', estimatedMinutes: 30, outcomeId: respiration.id });
  const bioNotes = await resource(bio, { type: 'note', title: 'My lecture notes', notes: 'Notes from weeks 7 to 9.', outcomeId: respiration.id });
  const photoVideo = await resource(bio, { type: 'video', title: 'Photosynthesis in ten minutes', url: 'https://example.com/videos/photosynthesis', estimatedMinutes: 10, outcomeId: photosynthesis.id });

  const readCh9 = await task(bio, { title: 'Read chapter 9', estimatedMinutes: 60, deadline: day(-3), status: 'complete', outcomeId: respiration.id, resourceIds: [bioReading.id] });
  const quizPrep = await task(bio, { title: 'Quiz prep: respiration', estimatedMinutes: 180, deadline: day(4), outcomeId: respiration.id });
  const summarize = await task(bio, { title: 'Summarize my notes', estimatedMinutes: 60, status: 'complete', parentTaskId: quizPrep.id, resourceIds: [bioNotes.id] });
  await task(bio, { title: 'Work through practice problems', estimatedMinutes: 60, status: 'in_progress', parentTaskId: quizPrep.id, resourceIds: [bioProblems.id] });
  await task(bio, { title: 'Timed mock quiz', estimatedMinutes: 60, parentTaskId: quizPrep.id });
  await task(bio, { title: 'Read chapter 10: photosynthesis', estimatedMinutes: 60, deadline: day(10), outcomeId: photosynthesis.id, resourceIds: [photoVideo.id] });
  await task(bio, { title: 'Draw the photosynthesis diagram from memory', estimatedMinutes: 30, deadline: day(14), outcomeId: photosynthesis.id });

  // ---- History ----
  const history = await subjectService.create(userId, plan.id, {
    name: 'History', description: 'World War I essay.', color: '#2b6cb0',
  });
  const causes = await outcome(history, 'Analyze the causes of World War I', 1, day(12));
  const sources = await outcome(history, 'Compare two primary sources', 3, day(20));

  const histReading = await resource(history, { type: 'reading', title: 'Chapter 5: The road to war', url: 'https://example.com/textbook/chapter-5', estimatedMinutes: 50, outcomeId: causes.id });
  await resource(history, { type: 'video', title: 'WWI documentary excerpt', url: 'https://example.com/videos/wwi', estimatedMinutes: 30, outcomeId: causes.id });

  // Overdue on purpose, so the demo shows the overdue state.
  const packet = await task(history, { title: 'Read the primary source packet', estimatedMinutes: 45, deadline: day(-2), outcomeId: sources.id });
  await task(history, { title: 'Outline the essay', estimatedMinutes: 60, deadline: day(6), status: 'in_progress', outcomeId: causes.id, resourceIds: [histReading.id] });
  await task(history, { title: 'Write the essay draft', estimatedMinutes: 150, deadline: day(12), outcomeId: causes.id });
  await task(history, { title: 'Revise and proofread', estimatedMinutes: 60, deadline: day(16), outcomeId: causes.id });

  // ---- Statistics ----
  const stats = await subjectService.create(userId, plan.id, {
    name: 'Statistics', description: 'Hypothesis testing.', color: '#6b46c1',
  });
  const ttest = await outcome(stats, 'Run and interpret a t-test', 2, day(19));
  const dataset = await resource(stats, { type: 'exercise', title: 'Practice dataset: sleep and grades', estimatedMinutes: 40, outcomeId: ttest.id });
  await task(stats, { title: 'Problem set 4', estimatedMinutes: 90, deadline: day(8), outcomeId: ttest.id, resourceIds: [dataset.id] });
  await task(stats, { title: 'Review the formula sheet', estimatedMinutes: 30, outcomeId: ttest.id });

  // ---- Availability: weekly windows, one blocked day, one day with extra time ----
  const weekly = [
    [1, '18:00', '20:00'], // Monday
    [3, '18:00', '20:00'], // Wednesday
    [4, '18:00', '19:30'], // Thursday
    [6, '10:00', '12:30'], // Saturday
    [0, '14:00', '16:00'], // Sunday
  ];
  for (const [weekday, startTime, endTime] of weekly) {
    await availabilityService.create(userId, plan.id, { kind: 'weekly', weekday, startTime, endTime });
  }
  await availabilityService.create(userId, plan.id, { kind: 'exception', onDate: day(5), startTime: '00:00', endTime: '23:59', available: false });
  await availabilityService.create(userId, plan.id, { kind: 'exception', onDate: day(9), startTime: '19:00', endTime: '21:00', available: true });

  // ---- Past sessions: two done, one missed ----
  await pastSession(plan, -5, '18:00', 60, readCh9, 'complete');
  await pastSession(plan, -3, '18:30', 60, summarize, 'complete');
  await pastSession(plan, -1, '19:00', 45, packet, 'not_started');

  // ---- Upcoming sessions: built by the real scheduler around the sessions above ----
  const schedule = await sessionService.applySchedule(userId, plan.id, { today: TODAY, nowMinutes: 0 });

  // ---- Practice questions: hand-written, so they are marked as the learner's own ----
  const manual = (outcomeId, question, answer) => ({ outcomeId, question, answer, source: 'manual', reviewStatus: 'approved' });
  await questionRepository.createMany(userId, bio.id, [
    manual(respiration.id, 'Where in the cell does glycolysis take place?', 'In the cytoplasm.'),
    manual(respiration.id, 'What are the net products of glycolysis per glucose molecule?', 'Two ATP, two NADH and two pyruvate.'),
    manual(respiration.id, 'Which stage of cellular respiration produces the most ATP?', 'Oxidative phosphorylation, the electron transport chain.'),
  ]);
  await questionRepository.createMany(userId, history.id, [
    manual(causes.id, 'Name two long-term causes of World War I.', 'For example militarism, the alliance system, imperial rivalry and nationalism.'),
  ]);
  await questionRepository.createMany(userId, stats.id, [
    manual(ttest.id, 'When would you use a paired t-test instead of an independent one?', 'When the two measurements come from the same subjects, such as before and after a change.'),
  ]);

  const report = await progressService.report(userId, plan.id, { today: TODAY, nowMinutes: 0 });
  console.log(`Done. ${schedule.createdCount} upcoming sessions were scheduled.`);
  if (schedule.conflicts.length) {
    console.log('The scheduler reported (expected: the overdue task is on purpose):');
    for (const c of schedule.conflicts) console.log(`  - ${c.message}`);
  }
  console.log(`Overall progress: ${report.overall.percentComplete}%, missed sessions: ${report.sessions.missed}`);
  console.log(`Sign in with ${DEMO.email} / ${DEMO.password}`);
}

try {
  await main();
} catch (err) {
  console.error('Seeding failed:', err.message);
  // Do not leave a half-built demo learner behind.
  if (userId) await pool.query('DELETE FROM users WHERE id = $1', [userId]).catch(() => {});
  process.exitCode = 1;
} finally {
  await pool.end();
}
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
require("../js/admin-programming-academy-library.js");
const library = globalThis.DoriAcademyLibrary;
assert.ok(library, "The academy library must register its public API.");
const stats = library.getStats();
const expectedTopics = 128;
const expectedCount = expectedTopics * 100;

assert.equal(stats.topicCount, expectedTopics, "The curriculum must contain 128 authored subtopics.");
assert.equal(stats.conceptCount, expectedCount, "The concept library must contain at least 10,000 cards.");
assert.equal(stats.questionCount, expectedCount, "The question bank must contain at least 10,000 problems.");
assert.ok(stats.conceptCount >= 10000);
assert.ok(stats.questionCount >= 10000);
assert.equal(stats.totalLearningItems, 25600);
assert.equal(stats.learningGroupCount, 1280, "128 topics × 10 paired dimensions must create 1,280 learning groups.");
assert.equal(typeof library.learningGroupAt, "function");
assert.equal(typeof library.learningGroupIdAt, "function");

assert.equal(stats.conceptsByLevel["기본"], 3840);
assert.equal(stats.conceptsByLevel["중급"], 5120);
assert.equal(stats.conceptsByLevel["고급"], 3840);
assert.equal(stats.questionsByLevel["기본"], 3840);
assert.equal(stats.questionsByLevel["중급"], 5120);
assert.equal(stats.questionsByLevel["고급"], 3840);

assert.equal(library.TOPICS.length, expectedTopics);
assert.equal(new Set(library.TOPICS.map(topic => topic.id)).size, expectedTopics, "Topic IDs must be unique.");
assert.equal(library.DIMENSIONS.length, 10);
assert.equal(library.QUESTION_TYPES.length, 10);
assert.equal(library.SCENARIOS.length, 10);
assert.equal(library.learningGroupIdAt(-1), null);
assert.equal(library.learningGroupAt(-1), null);
assert.equal(library.learningGroupIdAt(stats.learningGroupCount), null);
assert.equal(library.learningGroupAt(stats.learningGroupCount), null);
const groupIds = new Set();
for (let groupIndex = 0; groupIndex < stats.learningGroupCount; groupIndex++) {
  const group = library.learningGroupAt(groupIndex);
  assert.ok(group, "Learning group " + groupIndex + " must exist.");
  assert.ok(group.id && group.topic.id && group.dimension.id);
  assert.ok(group.dimension.questionType, "Each learning dimension must declare its matching quiz type.");
  assert.equal(group.index, groupIndex);
  assert.equal(group.concepts.length, 10);
  assert.equal(group.questions.length, 10);
  assert.ok(!groupIds.has(group.id), "Duplicate learning group ID: " + group.id);
  groupIds.add(group.id);
  for (let scenarioIndex = 0; scenarioIndex < 10; scenarioIndex++) {
    const concept = group.concepts[scenarioIndex];
    const question = group.questions[scenarioIndex];
    assert.equal(concept.topic, group.topic.title);
    assert.equal(concept.dimension, group.dimension.id);
    assert.equal(question.topic, group.topic.title);
    assert.equal(question.type, group.dimension.questionType, "Quiz type must match the learning dimension.");
    assert.equal(question.tier, group.dimension.level, "Quiz difficulty must match the learning dimension.");
    assert.equal(question.scenario, concept.scenario, "Each quiz question must match its concept scenario.");
    assert.ok(concept.id.includes(group.dimension.id));
  }
}
assert.equal(groupIds.size, 1280);

const conceptIds = new Set();
const questionIds = new Set();
const conceptsByLevel = { "기본":0,"중급":0,"고급":0 };
const questionsByLevel = { "기본":0,"중급":0,"고급":0 };

for (let index = 0; index < stats.conceptCount; index++) {
  const item = library.conceptAt(index);
  assert.ok(item, "Concept " + index + " must exist.");
  assert.ok(item.id && item.title && item.summary && item.explanation && item.practice);
  assert.ok(["기본","중급","고급"].includes(item.level));
  assert.ok(item.example && item.pitfall && item.verify);
  assert.ok(Array.isArray(item.tags) && item.tags.length >= 3);
  assert.ok(!conceptIds.has(item.id), "Duplicate concept ID: " + item.id);
  conceptIds.add(item.id);
  conceptsByLevel[item.level]++;
}

for (let index = 0; index < stats.questionCount; index++) {
  const item = library.questionAt(index);
  assert.ok(item, "Question " + index + " must exist.");
  assert.ok(item.id && item.q && item.e && item.topic);
  assert.ok(["기본","중급","고급"].includes(item.tier));
  assert.equal(item.o.length, 4);
  assert.ok(item.a >= 0 && item.a < 4);
  assert.ok(item.o[item.a] && item.e.includes(item.o[item.a]));
  assert.equal(new Set(item.o).size, 4, "Question options must be distinct: " + item.id);
  assert.ok(!questionIds.has(item.id), "Duplicate question ID: " + item.id);
  questionIds.add(item.id);
  questionsByLevel[item.tier]++;
}

assert.deepEqual(conceptsByLevel, stats.conceptsByLevel);
assert.deepEqual(questionsByLevel, stats.questionsByLevel);
assert.equal(library.conceptAt(-1), null);
assert.equal(library.conceptAt(stats.conceptCount), null);
assert.equal(library.questionAt(-1), null);
assert.equal(library.questionAt(stats.questionCount), null);

const conceptPage = library.getConceptPage({ page:2, pageSize:25, track:"css", level:"중급" });
assert.equal(conceptPage.page, 2);
assert.equal(conceptPage.pageSize, 25);
assert.ok(conceptPage.total > 25);
assert.ok(conceptPage.items.length > 0);
assert.ok(conceptPage.items.every(item => item.track === "css" && item.level === "중급"));

const questionPage = library.getQuestionPage({ page:1, pageSize:40, track:"javascript", level:"고급" });
assert.equal(questionPage.items.length, 40);
assert.ok(questionPage.total > 40);
assert.ok(questionPage.items.every(item => item.track === "javascript" && item.tier === "고급"));

const clampedQuestionPage = library.getQuestionPage({ page:999, pageSize:40, track:"javascript", level:"고급" });
assert.equal(clampedQuestionPage.page, clampedQuestionPage.pageCount, "Out-of-range pages must clamp to the final populated page.");
assert.ok(clampedQuestionPage.items.length > 0, "A clamped question page must not display an empty page.");
const emptySearchPage = library.getQuestionPage({ page:999, pageSize:40, query:"no-such-academy-topic-6a17" });
assert.equal(emptySearchPage.page, 1, "An empty search has exactly one navigable page.");
assert.equal(emptySearchPage.items.length, 0);

const searchPage = library.getConceptPage({ query:"CSS", page:1, pageSize:20 });
assert.ok(searchPage.total > 0);
assert.ok(searchPage.items.length > 0, "A matching search page must return visible results.");

const sample = library.sampleQuestions(20,{level:"고급",track:"game"});
assert.equal(sample.length,20);
assert.equal(new Set(sample.map(item=>item.id)).size,20);
assert.ok(sample.every(item=>item.tier==="고급" && item.track==="game"));

const html = readFileSync(new URL("../admin-programming-academy.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../js/admin-programming-academy.js", import.meta.url), "utf8");
const worker = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
assert.match(html, /id="view-journey"/);
assert.match(html, /data-view="journey"/);
assert.match(html, /id="view-concepts"/);
assert.match(html, /id="view-question-bank"/);
assert.match(html, /admin-programming-academy-library\.js\?v=20261213-academy-library-3/);
assert.match(html, /robots" content="noindex,nofollow,noarchive"/);
assert.match(app, /function renderJourney/);
assert.match(app, /function startJourneyQuiz/);
assert.match(app, /function submitJourneyQuiz/);
assert.match(app, /state\.journey\.passedGroups/);
assert.match(app, /renderConceptBank/);
assert.match(app, /renderQuestionBank/);
assert.match(app, /startBankQuiz/);
assert.match(app, /supabase\.auth\.onAuthStateChange/);
assert.match(app, /event==="SIGNED_OUT"/);
assert.match(app, /event==="TOKEN_REFRESHED"/);
assert.match(app, /queueMicrotask\(\(\)=>\{void verifyAdmin\(\);\}\)/);
assert.match(app, /let authSubscription = null/);
assert.match(app, /let academyUiBound = false/);
assert.match(app, /if \(academyUiBound\) return/);
assert.match(worker, /admin-programming-academy-library\.js\?v=20261213-academy-library-3/);
assert.match(worker, /admin-programming-academy\.js\?v=20261213-academy-5-learning-journey/);
assert.match(html, /admin-programming-academy\.js\?v=20261213-academy-5-learning-journey/);
assert.match(worker, /const CACHE_NAME = "doldol-site-pwa-v\d+-[^"]+";/, "The app shell must use a versioned cache name.");
const adminAuth = readFileSync(new URL("../js/dori-admin-auth.js", import.meta.url), "utf8");
assert.match(adminAuth, /admin_is_authorized/);
assert.doesNotMatch(adminAuth, /admin-request-verification|admin-verify-email|verification_required/);
assert.doesNotMatch(app, /verification_required/);
assert.doesNotMatch(html, /gateEmailVerify/);
assert.ok(html.includes("dori-admin-auth.js?v=20261213-admin-auth-2-no-2fa"));

console.log("DORI ACADEMY LIBRARY VALIDATION PASSED");
console.log("Topics: " + stats.topicCount);
console.log("Knowledge cards: " + stats.conceptCount + " (basic " + stats.conceptsByLevel["기본"] + ", intermediate " + stats.conceptsByLevel["중급"] + ", advanced " + stats.conceptsByLevel["고급"] + ")");
console.log("Question bank: " + stats.questionCount + " (basic " + stats.questionsByLevel["기본"] + ", intermediate " + stats.questionsByLevel["중급"] + ", advanced " + stats.questionsByLevel["고급"] + ")");
console.log("Total independent learning items: " + stats.totalLearningItems);

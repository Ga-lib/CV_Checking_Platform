// API tests: real Express app, real PDF parsing, fake AI client (no key or network).
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ai = require('../services/ai');
const app = require('../app');

const PDF = fs.readFileSync(path.join(__dirname, 'fixtures', 'sample-cv.pdf'));
let server;
let baseUrl;
let calls;
let nextReply;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

beforeEach(() => {
  calls = [];
  nextReply = null;
  ai.setClient({
    chat: {
      completions: {
        create: async (request) => {
          calls.push(request);
          if (nextReply instanceof Error) throw nextReply;
          return { choices: [{ message: { content: nextReply } }] };
        },
      },
    },
  });
});

function form(files, fields = {}) {
  const body = new FormData();
  for (const [field, name, data, type] of files) body.append(field, new Blob([data], { type }), name);
  for (const [key, value] of Object.entries(fields)) body.append(key, value);
  return body;
}

const post = (route, body) => fetch(`${baseUrl}${route}`, { method: 'POST', body });

test('health check lists the models in use', async () => {
  const body = await (await fetch(`${baseUrl}/`)).json();
  assert.equal(body.message, 'CV Platform API is running!');
  assert.equal(body.models.analysis, 'openai/gpt-oss-120b');
  assert.equal(body.models.ranking, 'openai/gpt-oss-20b');
});

test('analyse: a valid PDF is sent to the AI with the job description', async () => {
  nextReply = 'Here it is:\n```json\n{"ats_score": 140, "job_match_score": "72.4", "strengths": ["Python"]}\n```';
  const res = await post('/api/analyse', form(
    [['cv', 'cv.pdf', PDF, 'application/pdf']],
    { jobDescription: 'Junior backend developer: Python, FastAPI' },
  ));
  const body = await res.json();

  assert.equal(res.status, 200, JSON.stringify(body));
  assert.equal(body.analysis.ats_score, 100, 'scores are clamped to 0-100');
  assert.equal(body.analysis.job_match_score, 72);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].model, 'openai/gpt-oss-120b');
  assert.equal(calls[0].reasoning_effort, 'low');
  const prompt = calls[0].messages[1].content;
  assert.match(prompt, /Junior backend developer/);
  assert.match(prompt, /Alex Example/, 'the PDF text reaches the prompt');
});

test('analyse: a missing file gives a clear 400', async () => {
  const res = await post('/api/analyse', form([]));
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, 'No CV file uploaded');
});

test('analyse: a non-PDF file gives a JSON 400, not an HTML error page', async () => {
  const res = await post('/api/analyse', form([['cv', 'notes.txt', 'hello', 'text/plain']]));
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, 'Only PDF files are allowed.');
});

test('analyse: a file over 5 MB gives a JSON 413', async () => {
  const big = Buffer.alloc(6 * 1024 * 1024, 1);
  const res = await post('/api/analyse', form([['cv', 'big.pdf', big, 'application/pdf']]));
  assert.equal(res.status, 413);
  assert.equal((await res.json()).error, 'Each PDF must be 5 MB or smaller.');
});

test('analyse: an unreadable AI reply gives a 502 with a friendly message', async () => {
  nextReply = 'Sorry, I cannot help with that.';
  const res = await post('/api/analyse', form([['cv', 'cv.pdf', PDF, 'application/pdf']]));
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error, 'The AI returned an invalid response. Please try again.');
});

test('analyse: AI provider errors are not passed through to the browser', async () => {
  nextReply = Object.assign(new Error('404 model `x` does not exist'), { status: 404 });
  const res = await post('/api/analyse', form([['cv', 'cv.pdf', PDF, 'application/pdf']]));
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error, 'The AI service failed. Please try again later.');
});

test('recruiter: a job description is required', async () => {
  const res = await post('/api/recruiter', form([['cvs', 'a.pdf', PDF, 'application/pdf']]));
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, 'No job description provided');
});

test('recruiter: results are clamped and sorted on the server', async () => {
  nextReply = JSON.stringify({ results: [
    { filename: 'a.pdf', match_score: 40, matching_skills: ['SQL'] },
    { filename: 'b.pdf', match_score: 130 },
    { filename: 'c.pdf', match_score: 'n/a' },
  ] });
  const res = await post('/api/recruiter', form(
    [['cvs', 'a.pdf', PDF, 'application/pdf'], ['cvs', 'b.pdf', PDF, 'application/pdf']],
    { jobDescription: 'Python developer' },
  ));
  const body = await res.json();

  assert.equal(res.status, 200, JSON.stringify(body));
  assert.deepEqual(body.results.map((r) => [r.filename, r.match_score]), [['b.pdf', 100], ['a.pdf', 40], ['c.pdf', 0]]);
  assert.deepEqual(body.results[1].missing_skills, []);
  assert.equal(calls[0].model, 'openai/gpt-oss-20b');
});

test('recruiter: more than 20 CVs gives a clear 400', async () => {
  const files = Array.from({ length: 21 }, (_, i) => ['cvs', `${i}.pdf`, PDF, 'application/pdf']);
  const res = await post('/api/recruiter', form(files, { jobDescription: 'Python developer' }));
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /at most 20 CVs|more than 20 CVs/);
});

test('unknown routes return JSON 404', async () => {
  const res = await fetch(`${baseUrl}/api/nope`);
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: 'Not found' });
});

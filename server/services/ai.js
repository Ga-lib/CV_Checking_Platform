const Groq = require('groq-sdk');

// Groq retires and restricts models over time (Llama 3.3 70B and 3.1 8B are now
// Enterprise-only), so model names come from the environment with working defaults.
const ANALYSIS_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const RANKING_MODEL = process.env.GROQ_RANKING_MODEL || 'openai/gpt-oss-20b';

let client = null;

function getClient() {
  if (!client) client = new Groq({ apiKey: process.env.GROQ_API_KEY });
  return client;
}

/** Replaces the Groq client, so tests can run without network access or a key. */
function setClient(fake) {
  client = fake;
}

/**
 * Sends a system + user prompt and returns the reply text.
 * GPT-OSS models spend part of the token budget on reasoning, so they get
 * low reasoning effort and a larger budget; other models get the budget as is.
 */
async function complete({ model, system, user, maxTokens }) {
  const isGptOss = model.startsWith('openai/gpt-oss');
  const request = {
    model,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    temperature: 0.3,
    max_tokens: isGptOss ? maxTokens + 2000 : maxTokens,
  };
  if (isGptOss) request.reasoning_effort = 'low';

  const completion = await getClient().chat.completions.create(request);
  const text = completion.choices?.[0]?.message?.content;
  if (!text || !text.trim()) {
    const error = new Error('The AI returned an empty response. Please try again.');
    error.status = 502;
    throw error;
  }
  return text;
}

module.exports = { complete, setClient, ANALYSIS_MODEL, RANKING_MODEL };

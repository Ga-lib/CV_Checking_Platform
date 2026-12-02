/**
 * Parses the JSON object in an AI reply. Handles ```json fences and any text
 * before or after the object. Throws an error with status 502 if there is none.
 */
function parseAIResponse(text) {
  const clean = String(text || '').replace(/```(?:json)?/gi, '').trim();
  const start = clean.indexOf('{');
  const end = clean.lastIndexOf('}');
  try {
    if (start === -1 || end <= start) throw new Error('no JSON object');
    return JSON.parse(clean.slice(start, end + 1));
  } catch (error) {
    console.error('Failed to parse AI response:', text);
    const parseError = new Error('The AI returned an invalid response. Please try again.');
    parseError.status = 502;
    throw parseError;
  }
}

/**
 * Truncates text to a maximum number of characters to stay within API token limits.
 * Roughly 4 characters per token.
 */
function truncateText(text, maxChars = 30000) {
  if (!text) return '';
  if (text.length <= maxChars) return text;
  return text.substring(0, maxChars) + '... [TRUNCATED DUE TO SIZE LIMITS]';
}

/** Turns any value into a whole number between min and max (default 0-100). */
function clampScore(value, min = 0, max = 100) {
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return min;
  return Math.min(max, Math.max(min, number));
}

module.exports = { parseAIResponse, truncateText, clampScore };

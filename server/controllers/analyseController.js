const { extractTextFromPDF } = require('../utils/pdfExtractor');
const { parseAIResponse, truncateText, clampScore } = require('../utils/aiHelper');
const ai = require('../services/ai');

const analyseCV = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No CV file uploaded' });
    }

    const jobDescription = truncateText(req.body.jobDescription, 4000); // Tightened limit

    let cvText;
    try {
      cvText = await extractTextFromPDF(req.file.buffer);
      cvText = truncateText(cvText, 20000); // Tightened limit to ~5k tokens
    } catch (pdfError) {
      console.error('PDF extraction error:', pdfError);
      return res.status(400).json({ error: 'Could not extract text from PDF. Please ensure it is a valid PDF.' });
    }

    if (!cvText || cvText.trim().length === 0) {
      return res.status(400).json({ error: 'The uploaded PDF appears to be empty or non-parseable.' });
    }

    const systemPrompt = 'You are an expert CV/Resume analyst and ATS specialist. Always respond with valid JSON only. No extra text, no markdown, no backticks.';
    
    let userPrompt = `Analyse the following CV and provide evaluation in this EXACT JSON format:

{
  "ats_score": <number 0-100>,
  "overall_summary": "<2-3 sentence summary>",
  "strengths": ["<strength 1>", "<strength 2>", "<strength 3>"],
  "weaknesses": ["<weakness 1>", "<weakness 2>", "<weakness 3>"],
  "missing_skills": ["<skill 1>", "<skill 2>", "<skill 3>"],
  "formatting_feedback": "<specific formatting advice>",
  "improvement_suggestions": ["<suggestion 1>", "<suggestion 2>", "<suggestion 3>"],
  "score_breakdown": {
    "formatting": <number 0-25>,
    "keywords": <number 0-25>,
    "experience": <number 0-25>,
    "skills": <number 0-25>
  }
}`;

    if (jobDescription) {
      userPrompt = `Analyse the following CV in the context of the provided JOB DESCRIPTION and provide evaluation in this EXACT JSON format:

{
  "ats_score": <number 0-100>,
  "job_match_score": <number 0-100>,
  "overall_summary": "<How well the candidate matches the job description in 2-3 sentences>",
  "strengths": ["<strength relevant to job>", "<strength 2>", "<strength 3>"],
  "weaknesses": ["<weakness relative to job gaps>", "<weakness 2>", "<weakness 3>"],
  "missing_skills": ["<specific skill from JD missing in CV>", "<skill 2>", "<skill 3>"],
  "formatting_feedback": "<specific formatting advice>",
  "improvement_suggestions": ["<how to better align CV with this specific JD>", "<suggestion 2>", "<suggestion 3>"],
  "score_breakdown": {
    "formatting": <number 0-25>,
    "keywords": <number 0-25>,
    "experience": <number 0-25>,
    "skills": <number 0-25>
  }
}

JOB DESCRIPTION:
${jobDescription}
`;
    }

    userPrompt += `\n\nCV Content:\n${cvText}`;

    const reply = await ai.complete({
      model: ai.ANALYSIS_MODEL,
      system: systemPrompt,
      user: userPrompt,
      maxTokens: 1500,
    });

    const analysis = parseAIResponse(reply);
    analysis.ats_score = clampScore(analysis.ats_score);
    if (analysis.job_match_score !== undefined) {
      analysis.job_match_score = clampScore(analysis.job_match_score);
    }

    res.json({ success: true, analysis });

  } catch (error) {
    console.error('Analysis error:', error);
    const [status, message] = errorResponse(error, 'Failed to analyse CV. Please try again.');
    res.status(status).json({ error: message });
  }
};

/**
 * Picks the status and message the browser sees. Our own errors (502) keep their
 * message; errors from the AI provider become a generic 502, with the details
 * only in the server log.
 */
function errorResponse(error, fallback) {
  if (error.status === 429) return [429, 'The AI service is busy right now. Please try again in a minute.'];
  if (error.status === 502) return [502, error.message];
  if (error.status) return [502, 'The AI service failed. Please try again later.'];
  return [500, fallback];
}

module.exports = { analyseCV, errorResponse };
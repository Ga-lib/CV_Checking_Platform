const { extractTextFromPDF } = require('../utils/pdfExtractor');
const { parseAIResponse, truncateText, clampScore } = require('../utils/aiHelper');
const ai = require('../services/ai');
const { errorResponse } = require('./analyseController');

const rankCandidates = async (req, res) => {
    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({ error: 'No CV files uploaded' });
        }

        const jobDescription = truncateText(req.body.jobDescription, 4000); // Limit JD
        if (!jobDescription) {
            return res.status(400).json({ error: 'No job description provided' });
        }

        // Extract text from all CVs
        const candidates = await Promise.all(
            req.files.map(async (file) => {
                try {
                    let text = await extractTextFromPDF(file.buffer);
                    text = truncateText(text, 2000); // Strict limit per CV for ranking
                    return { filename: file.originalname, text };
                } catch (err) {
                    console.error(`Failed to extract text from ${file.originalname}:`, err);
                    return { filename: file.originalname, text: '[TEXT EXTRACTION FAILED]', error: true };
                }
            })
        );

        const validCandidates = candidates.filter(c => !c.error && c.text.trim().length > 0);

        if (validCandidates.length === 0) {
            return res.status(400).json({ error: 'None of the uploaded CVs could be parsed.' });
        }

        // Rank all candidates with AI
        const reply = await ai.complete({
            model: ai.RANKING_MODEL,
            system: 'You are an expert recruiter and ATS specialist. Always respond with valid JSON only. No extra text, no markdown, no backticks.',
            user: `You are ranking candidates for a job position.

JOB DESCRIPTION:
${jobDescription}

CANDIDATES:
${validCandidates.map((c, i) => `Candidate ${i + 1} (${c.filename}):\n${c.text}`).join('\n\n---\n\n')}

Rank ALL candidates and return this EXACT JSON format:
{
  "results": [
    {
      "filename": "<exact filename>",
      "match_score": <number 0-100>,
      "reasoning": "<2-3 sentence explanation of why this candidate matches or doesn't match>",
      "matching_skills": ["<skill 1>", "<skill 2>", "<skill 3>"],
      "missing_skills": ["<skill 1>", "<skill 2>", "<skill 3>"]
    }
  ]
}

Order results from highest to lowest match_score.`,
            maxTokens: 2500,
        });

        const parsed = parseAIResponse(reply);
        if (!Array.isArray(parsed.results)) {
            return res.status(502).json({ error: 'The AI returned an invalid response. Please try again.' });
        }

        // Don't trust the AI's ordering or score range: clamp scores and sort here.
        const results = parsed.results
            .map((r) => ({
                ...r,
                match_score: clampScore(r.match_score),
                matching_skills: Array.isArray(r.matching_skills) ? r.matching_skills : [],
                missing_skills: Array.isArray(r.missing_skills) ? r.missing_skills : [],
            }))
            .sort((a, b) => b.match_score - a.match_score);

        // CVs that could not be read are listed too, so the recruiter knows.
        const skipped = candidates.filter((c) => c.error).map((c) => c.filename);

        res.json({ success: true, results, skipped });

    } catch (error) {
        console.error('Ranking error:', error);
        const [status, message] = errorResponse(error, 'Failed to rank candidates. Please try again.');
        res.status(status).json({ error: message });
    }
};

module.exports = { rankCandidates };
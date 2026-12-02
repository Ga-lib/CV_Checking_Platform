const express = require('express');
const cors = require('cors');

const analyseRoute = require('./routes/analyse');
const recruiterRoute = require('./routes/recruiter');
const errorHandler = require('./middleware/errorHandler');
const { ANALYSIS_MODEL, RANKING_MODEL } = require('./services/ai');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/analyse', analyseRoute);
app.use('/api/recruiter', recruiterRoute);

// Health check: also shows which models are in use.
app.get('/', (req, res) => {
  res.json({
    message: 'CV Platform API is running!',
    models: { analysis: ANALYSIS_MODEL, ranking: RANKING_MODEL },
  });
});

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errorHandler);

module.exports = app;

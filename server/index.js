const dotenv = require('dotenv');

dotenv.config();

if (!process.env.GROQ_API_KEY) {
  console.error('CRITICAL ERROR: GROQ_API_KEY is not defined in .env file.');
  process.exit(1);
}

const app = require('./app');

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

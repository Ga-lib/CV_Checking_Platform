## 📄 CVGenius (CV Checking Platform):
CVGenius is a full-stack web application designed to automate, streamline, and optimize the resume review process. It features a decoupled frontend-backend architecture and is built predominantly using JavaScript, CSS, and HTML.

## 🌐 Live: https://cv-checking-platform.vercel.app/

<img width="1904" height="916" alt="image" src="https://github.com/user-attachments/assets/e273a32b-80ad-4b5f-b96e-207ae6f1a94b" />

<img width="1901" height="915" alt="image" src="https://github.com/user-attachments/assets/80442305-b252-4140-a8e4-6a6f590a358b" />

<img width="1900" height="909" alt="image" src="https://github.com/user-attachments/assets/c2c25a87-30ff-4294-adc5-dc3be1f94432" />


## ✨ Features: 
* Automated CV Parsing: Extracts layout structure, text details, and key metrics.
* Real-time Scoring: Evaluates resume quality against common industry benchmarks.
* Keyword Optimization: Identifies missing skills and technical gaps based on target roles.
* Intuitive UI/UX: Features a polished, user-friendly interactive interface.

## 🧱 Tech Stack:
* **Client:** React 19 + Vite, deployed on Vercel
* **Server:** Node.js + Express 5, deployed on Render
* **AI:** Groq API (`openai/gpt-oss-120b` for CV analysis, `openai/gpt-oss-20b` for ranking many CVs at once)
* **PDF parsing:** pdf2json

## 🚀 Run it locally:

**Server**
```bash
cd server
npm install
cp .env.example .env      # then add your GROQ_API_KEY
npm start                 # http://localhost:5000
```

**Client**
```bash
cd client
npm install
echo "VITE_API_URL=http://localhost:5000" > .env.local
npm run dev               # http://localhost:5173
```

Without `VITE_API_URL`, the client uses the live API on Render.

## ⚙️ Server settings:

| Variable | Default | Meaning |
|---|---|---|
| `GROQ_API_KEY` | – | Required. Free at [console.groq.com](https://console.groq.com/keys) |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Model for single CV analysis |
| `GROQ_RANKING_MODEL` | `openai/gpt-oss-20b` | Faster model for ranking up to 20 CVs |
| `PORT` | `5000` | Server port |

Groq retires models over time. If analysis fails with an AI error, check the server log and pick a current model from [Groq's model list](https://console.groq.com/docs/models).

## 📡 API:

| Method | Endpoint | Body (multipart form) | Returns |
|---|---|---|---|
| `GET` | `/` | – | Health check and the models in use |
| `POST` | `/api/analyse` | `cv` (one PDF, max 5 MB), optional `jobDescription` | ATS score, strengths, weaknesses, missing skills, suggestions |
| `POST` | `/api/recruiter` | `cvs` (up to 20 PDFs), `jobDescription` | Candidates ranked by match score, plus any CVs that could not be read |

Errors always come back as JSON, e.g. `{"error": "Only PDF files are allowed."}`.

## 🧪 Tests:

```bash
cd server && npm test
```

The tests run the real Express app and real PDF parsing, with a fake AI client, so they need no API key. They cover valid uploads, wrong file types, files over 5 MB, too many files, bad AI replies and AI provider errors. GitHub Actions runs them, plus the client's lint and build, on every push.

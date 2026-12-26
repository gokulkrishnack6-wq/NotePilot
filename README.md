# NotePilot

Your AI co-pilot for turning PDFs and notes into summaries, flashcards, and quizzes.

---

## Overview

NotePilot is a full-stack AI study assistant web application built with a **React + Vite + TypeScript** frontend and a **Node.js + Express + TypeScript** backend powered by **MongoDB** and the **Google Gemini API**.

---

## Features

- **User Authentication:** Secure registration, login, password hashing (`bcryptjs`), JWT-based sessions, and protected routes.
- **Personalized Dashboard:** Greeting header, live clock, and quick access to all AI study tools.
- **Ask AI (Chat):** Ask study questions and get rich Markdown-formatted answers powered by Gemini (`gemini-2.5-pro`).
- **Summaries:** Paste notes or text and generate paragraph, key-point, or bullet-list summaries.
- **Quiz Generator:** Create adaptive quizzes with configurable question count (1–20), difficulty (`easy`, `medium`, `hard`), and question type (`multiple-choice`, `true-false`, `short-answer`, `mixed`).
- **Flashcards:** Generate Basic, Q&A, or Cloze flashcards for active recall.
- **Image Generation:** Turn study concepts into AI-generated visual aids.
- **PDF Parsing Utilities:** Client-side (`pdfjs-dist`) and backend (`pdf-parse` + `multer`) PDF extraction utilities.

---

## Tech Stack

- **Frontend (`frontend/`):** React 19, TypeScript, Vite 7, Tailwind CSS 3, React Router, Axios, `react-markdown`, `pdfjs-dist`
- **Backend (`notepilot-backend/`):** Node.js, Express, TypeScript, MongoDB (Mongoose), JWT, `bcryptjs`, Helmet, CORS, rate limiting, Zod, Joi, `multer`, `pdf-parse`
- **AI:** Google Gemini API (`@google/generative-ai`, `@google/genai`), OpenAI SDK installed

---

## Project Structure

```text
.
├── frontend/             # React + Vite + TypeScript web app (notepilot-frontend)
└── notepilot-backend/    # Node.js + Express + TypeScript API (notepilot-backend)
```

---

## Local Development

### Prerequisites

- Node.js (v18+ recommended)
- npm
- MongoDB (local instance or [MongoDB Atlas](https://www.mongodb.com/atlas) free cluster)
- [Google Gemini API key](https://aistudio.google.com/)

### 1. Backend Setup

```sh
cd notepilot-backend
npm install
```

Create a `.env` file in `notepilot-backend/`:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret_at_least_16_chars
JWT_EXPIRES_IN=7d
GEMINI_API_KEY=your_gemini_api_key
FRONTEND_URL=http://localhost:5173
```

> **Note:** For local development, make sure `cors` in `notepilot-backend/src/app.ts` allows `http://localhost:5173`.

Start the backend:

```sh
npm run dev
```

The API runs at `http://localhost:5000`. Health check: `GET http://localhost:5000/health`.

### 2. Frontend Setup

```sh
cd ../frontend
npm install
```

Create a `.env` file in `frontend/`:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend:

```sh
npm run dev
```

The app runs at `http://localhost:5173`.

---

## API Endpoints

### Auth (`/api/auth`)
- `POST /api/auth/register` — Register a new user
- `POST /api/auth/login` — Log in and receive a JWT
- `GET /api/auth/profile` — Get user profile *(protected)*
- `PUT /api/auth/profile` — Update user profile *(protected)*
- `GET /api/auth/usage` — Get usage stats *(protected)*

### AI (`/api/ai`) *(all protected)*
- `POST /api/ai/ask` — Ask a question to Gemini
- `POST /api/ai/summary` — Generate a summary from text
- `POST /api/ai/quiz` — Generate a quiz from content
- `POST /api/ai/flashcards` — Generate flashcards from content
- `POST /api/ai/image` — Generate an image from a prompt

*(Additional route modules `chatRoutes.ts`, `pdfRoutes.ts`, and `studyRoutes.ts` exist in `notepilot-backend/src/routes/` and are not currently mounted in `app.ts`.)*

---

## License

MIT

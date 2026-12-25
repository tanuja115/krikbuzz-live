# 🏏 Krikbuzz Live – AI Cricket Centre

**Every ball. Every moment. Every fan.**

## About the Project

Krikbuzz Live is a full-stack cricket web application that provides live cricket score updates, ball-by-ball commentary, fan chat, match predictions, leaderboard, and AI-powered cricket assistance.

## Features

1. **Live Cricket Score**
   - Real-time score updates using Socket.IO.
   - Runs, wickets, and overs display.
   - India vs Australia demo match simulation.

2. **Ball-by-Ball Match History**
   - Stores ball records in SQLite.
   - Displays previous ball updates.
   - Shows innings, batting team, overs, and score.

3. **Live Match Commentary**
   - Ball-by-ball commentary.
   - AI-generated commentary where available.

4. **Ask the Match – Gemini AI**
   - Ask cricket-related questions.
   - Get AI-generated answers using Google Gemini.

5. **Fan Chat**
   - Real-time messaging.
   - Chat history stored in SQLite.

6. **Predict the Winner**
   - Fans predict the winning team.
   - Correct prediction earns 10 points.
   - Predictions close after the match finishes.

7. **Top Fans Leaderboard**
   - Displays fan points and rankings.

## Technologies Used

- React.js
- Vite
- Node.js
- Express.js
- Socket.IO
- SQLite
- Better-SQLite3
- Google Gemini API
- CSS

## Project Structure

```text
krikbuzz-live/
├── public/
├── src/
│   ├── App.jsx
│   ├── App.css
│   ├── index.css
│   └── main.jsx
├── server/
│   ├── server.js
│   └── database.js
├── .gitignore
├── package.json
├── index.html
└── README.md
```

## Installation and Setup

### 1. Clone the project

```bash
git clone https://github.com/tanuja115/krikbuzz-live.git
cd krikbuzz-live
```

### 2. Install frontend dependencies

```bash
npm install
```

### 3. Install backend dependencies

```bash
cd server
npm install
```

### 4. Configure environment variables

Create a `.env` file inside the `server` folder.

Add:

```env
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
```

Use your own Gemini API key. Never upload the actual key to GitHub.

### 5. Start the backend

From the `server` folder:

```bash
node server.js
```

Backend URL: `http://localhost:4000`

### 6. Start the frontend

Open another terminal in the project root:

```bash
npm run dev
```

Frontend URL: `http://localhost:5173`

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/predictions` | Get predictions |
| POST | `/api/predictions` | Submit prediction |
| GET | `/api/leaderboard` | Get leaderboard |
| POST | `/api/ask` | Ask Gemini AI |
| GET | `/api/matches/demo/balls` | Get ball history |

## Database

SQLite stores:
- Fan chat messages
- Match predictions
- Ball-by-ball match history

## Project Objective

To build an interactive cricket platform where fans can follow match updates, view commentary, chat with other fans, predict match results, and ask cricket-related questions to an AI assistant.

## Developer

**Project Name:** Krikbuzz Live – AI Cricket Centre

**Project Type:** Full Stack Web Development

**Built with ❤️ using React, Node.js, Socket.IO, SQLite, and Gemini AI.**

---

**Every ball. Every moment. Every fan.** 🏏

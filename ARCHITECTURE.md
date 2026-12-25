# Krikbuzz Live – System Architecture

## 1. Project Overview
Krikbuzz Live is a full-stack AI-powered cricket web application that provides live match updates, commentary, fan interaction, predictions, and AI-powered cricket assistance.

## 2. Frontend
- React.js for the user interface.
- Vite for development and building.
- Socket.IO Client for real-time communication.
- CSS for responsive styling.

## 3. Backend
- Node.js and Express.js for REST APIs.
- Socket.IO for real-time score updates, commentary, and fan chat.
- Google Gemini API for AI-powered cricket answers and commentary.

## 4. Database
SQLite with Better-SQLite3 stores:
- Ball-by-ball match history.
- Fan chat messages.
- Match predictions and results.

## 5. Application Flow
1. Users open the React frontend.
2. The frontend connects to the backend using HTTP APIs and Socket.IO.
3. The backend manages match simulation and real-time events.
4. Match history, chat messages, and predictions are stored in SQLite.
5. Gemini AI generates cricket-related responses.

## 6. Deployment
- Frontend: Vercel
- Backend: Render
- Source Code: GitHub

## 7. Main Features
- Live cricket score updates.
- Ball-by-ball history and commentary.
- Fan chat.
- Winner predictions.
- Leaderboard.
- Gemini AI cricket assistant.

## 8. Technology Stack
React, Vite, Node.js, Express, Socket.IO, SQLite, Better-SQLite3, Google Gemini API, and CSS.

require("dotenv").config();

const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");
const { GoogleGenAI } = require("@google/genai");
const db = require("./database");

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json());

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

// Gemini AI setup
if (!process.env.GEMINI_API_KEY) {
  console.error("GEMINI_API_KEY is missing in .env file");
  process.exit(1);
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

// Match data
let match = {
  id: "demo",
  team1: "India",
  team2: "Australia",
  battingTeam: "India",
  runs: 186,
  wickets: 4,
  overs: 18,
  balls: 2,
  innings: 1,
  firstInningsRuns: null,
  target: null,
  status: "LIVE",
  result: null,
};

let ballCounter = 0;
let simulationRunning = false;

// Load saved chat messages
function loadChatMessages() {
  return db.prepare(`
    SELECT
      id,
      username AS name,
      message AS text,
      created_at AS time
    FROM chat_messages
    WHERE match_id = ?
    ORDER BY id DESC
    LIMIT 100
  `).all(match.id).reverse();
}

// Chat moderation
const blockedWords = [
  "badword1",
  "badword2",
  "badword3",
];

function containsBlockedWord(message) {
  const words = message.toLowerCase().split(/\s+/);
  return words.some((word) => blockedWords.includes(word));
}

// Socket.IO connection
io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  socket.emit("scoreUpdate", { ...match });

  try {
    socket.emit("chatHistory", loadChatMessages());
  } catch (error) {
    console.error("Chat history error:", error.message);
    socket.emit("chatHistory", []);
  }

  if (match.status === "FINISHED" && match.result) {
    socket.emit("commentaryUpdate", match.result);
  }

  // Fan Chat
  socket.on("sendMessage", (data) => {
    const text = String(data?.text || "").trim();
    const username = String(data?.username || "Cricket Fan").trim();

    if (!text || text.length > 300) return;
    if (!username || username.length > 30) return;

    if (containsBlockedWord(text)) {
      socket.emit("chatError", {
        message: "Your message contains inappropriate language.",
      });
      return;
    }

    try {
      const result = db.prepare(`
        INSERT INTO chat_messages (match_id, username, message)
        VALUES (?, ?, ?)
      `).run(match.id, username, text);

      const savedMessage = db.prepare(`
        SELECT
          id,
          username AS name,
          message AS text,
          created_at AS time
        FROM chat_messages
        WHERE id = ?
      `).get(result.lastInsertRowid);

      io.emit("newMessage", savedMessage);
    } catch (error) {
      console.error("Chat save error:", error.message);
    }
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

// Health API
app.get("/api/health", (req, res) => {
  res.json({ status: "Backend is running!" });
});

// Match API
app.get("/api/matches/demo", (req, res) => {
  res.json(match);
});

// Ball history API
app.get("/api/matches/demo/balls", (req, res) => {
  try {
    const balls = db.prepare(`
      SELECT *
      FROM match_balls
      WHERE match_id = ?
      ORDER BY id ASC
    `).all(match.id);

    res.json({
      matchId: match.id,
      totalBalls: balls.length,
      balls,
    });
  } catch (error) {
    console.error("Ball history error:", error.message);
    res.status(500).json({
      error: "Could not load ball history.",
    });
  }
});

// Submit prediction
app.post("/api/predictions", (req, res) => {
  try {
    const username = String(req.body?.username || "").trim();
    const predictedWinner = String(
      req.body?.predictedWinner || ""
    ).trim();

    if (!username || username.length > 30) {
      return res.status(400).json({
        error: "Username is required (maximum 30 characters).",
      });
    }

    if (![match.team1, match.team2].includes(predictedWinner)) {
      return res.status(400).json({
        error: "Please select India or Australia.",
      });
    }

    if (match.status !== "LIVE") {
      return res.status(400).json({
        error: "Predictions are closed for this match.",
      });
    }

    const existing = db.prepare(`
      SELECT id FROM predictions
      WHERE match_id = ? AND username = ?
    `).get(match.id, username);

    if (existing) {
      return res.status(409).json({
        error: "You have already submitted a prediction.",
      });
    }

    db.prepare(`
      INSERT INTO predictions
      (match_id, username, predicted_winner)
      VALUES (?, ?, ?)
    `).run(match.id, username, predictedWinner);

    res.status(201).json({
      message: "Prediction submitted successfully!",
      username,
      predictedWinner,
    });
  } catch (error) {
    console.error("Prediction error:", error.message);
    res.status(500).json({
      error: "Could not save your prediction.",
    });
  }
});

// Get predictions
app.get("/api/predictions", (req, res) => {
  try {
    const counts = db.prepare(`
      SELECT predicted_winner, COUNT(*) AS total
      FROM predictions
      WHERE match_id = ?
      GROUP BY predicted_winner
    `).all(match.id);

    const total = db.prepare(`
      SELECT COUNT(*) AS total
      FROM predictions
      WHERE match_id = ?
    `).get(match.id);

    const username = String(req.query.username || "").trim();

    let myPrediction = null;

    if (username) {
      myPrediction = db.prepare(`
        SELECT predicted_winner, is_correct, points
        FROM predictions
        WHERE match_id = ? AND username = ?
      `).get(match.id, username) || null;
    }

    res.json({
      matchId: match.id,
      status: match.status,
      predictions: counts,
      totalPredictions: total.total,
      myPrediction,
      result: match.result,
    });
  } catch (error) {
    console.error("Get predictions error:", error.message);
    res.status(500).json({
      error: "Could not load predictions.",
    });
  }
});

// Leaderboard API
app.get("/api/leaderboard", (req, res) => {
  try {
    const leaderboard = db.prepare(`
      SELECT
        username,
        SUM(points) AS totalPoints,
        SUM(is_correct) AS correctPredictions,
        COUNT(*) AS totalPredictions
      FROM predictions
      WHERE match_id = ?
      GROUP BY username
      ORDER BY
        totalPoints DESC,
        correctPredictions DESC,
        username ASC
      LIMIT 50
    `).all(match.id);

    res.json({
      matchId: match.id,
      leaderboard,
    });
  } catch (error) {
    console.error("Leaderboard error:", error.message);
    res.status(500).json({
      error: "Could not load leaderboard.",
    });
  }
});

// AI Match Q&A
app.post("/api/ask", async (req, res) => {
  try {
    const question = String(req.body?.question || "").trim();

    if (!question || question.length > 300) {
      return res.status(400).json({
        error: "Please enter a question (maximum 300 characters).",
      });
    }

    const prompt = `
You are Krikbuzz Live AI, a helpful cricket expert.

Match: ${match.team1} vs ${match.team2}
Batting team: ${match.battingTeam}
Score: ${match.runs}/${match.wickets}
Overs: ${match.overs}.${match.balls}
Innings: ${match.innings}
Target: ${match.target ?? "Not set yet"}
Status: ${match.status}
Final result: ${match.result ?? "Not finished"}

User question: ${question}

Answer in simple English.
Keep the answer within 60 words.
Use current match data where relevant.
Do not invent player names, statistics, or events.
If information is unavailable, clearly say so.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: {
        maxOutputTokens: 150,
        temperature: 0.7,
      },
    });

    res.json({
      answer:
        response.text?.trim() ||
        "Sorry, I could not generate an answer.",
    });
  } catch (error) {
    console.error("AI Q&A error:", error.message);
    res.status(500).json({
      error: "AI could not answer right now. Please try again.",
    });
  }
});

// Fallback commentary
function generateCommentary(result) {
  if (result === "W") {
    return "WICKET! What a breakthrough! The batter is out!";
  }

  if (result === 6) {
    return "SIX! What a massive hit!";
  }

  if (result === 4) {
    return "FOUR! Beautiful shot!";
  }

  if (result === 0) {
    return "Dot ball! Excellent bowling!";
  }

  return `${result} run(s)! The batters keep the scoreboard moving!`;
}

// Gemini AI commentary
async function generateAICommentary(result, currentMatch) {
  try {
    const prompt = `
You are an exciting professional cricket commentator.

Match: ${currentMatch.team1} vs ${currentMatch.team2}
Batting team: ${currentMatch.battingTeam}
Score: ${currentMatch.runs}/${currentMatch.wickets}
Overs: ${currentMatch.overs}.${currentMatch.balls}
Innings: ${currentMatch.innings}
Latest ball result: ${result}

Write one exciting cricket commentary sentence.
Use simple English.
Keep it under 25 words.
Do not invent player names or match events.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: {
        maxOutputTokens: 80,
        temperature: 0.8,
      },
    });

    const commentary = response.text?.trim();

    if (!commentary) {
      throw new Error("Gemini returned empty commentary");
    }

    return commentary;
  } catch (error) {
    console.error("Gemini Commentary error:", error.message);
    return generateCommentary(result);
  }
}

// Start second innings
function startSecondInnings() {
  match = {
    ...match,
    battingTeam: match.team2,
    runs: 0,
    wickets: 0,
    overs: 0,
    balls: 0,
    innings: 2,
    status: "LIVE",
    result: null,
  };

  const commentary =
    `${match.team2} need ${match.target} runs to win! Second innings begins!`;

  io.emit("scoreUpdate", { ...match });
  io.emit("commentaryUpdate", commentary);

  console.log(commentary);
}

// Finish match and award points
function finishMatch() {
  match.status = "FINISHED";

  if (match.runs >= match.target) {
    const wicketsLeft = 10 - match.wickets;
    match.result = `${match.team2} won by ${wicketsLeft} wickets!`;
  } else if (match.runs === match.firstInningsRuns) {
    match.result = "The match is tied!";
  } else {
    const runsDifference = match.firstInningsRuns - match.runs;
    match.result = `${match.team1} won by ${runsDifference} runs!`;
  }

  let winner = null;

  if (match.runs > match.firstInningsRuns) {
    winner = match.team2;
  } else if (match.runs < match.firstInningsRuns) {
    winner = match.team1;
  }

  db.prepare(`
    UPDATE predictions
    SET
      is_correct = CASE
        WHEN predicted_winner = ? AND ? IS NOT NULL THEN 1
        ELSE 0
      END,
      points = CASE
        WHEN predicted_winner = ? AND ? IS NOT NULL THEN 10
        ELSE 0
      END
    WHERE match_id = ?
  `).run(winner, winner, winner, winner, match.id);

  io.emit("scoreUpdate", { ...match });
  io.emit("commentaryUpdate", match.result);

  console.log("MATCH FINISHED:", match.result);
  console.log("Predictions evaluated. Winner:", winner || "Tie");
}

// Ball simulator with SQLite persistence
async function simulateBall() {
  if (simulationRunning || match.status === "FINISHED") return;

  simulationRunning = true;

  try {
    if (match.status === "INNINGS_BREAK") {
      startSecondInnings();
      return;
    }

    const ballResults = [0, 1, 2, 3, 4, 6, "W"];

    const result =
      ballResults[Math.floor(Math.random() * ballResults.length)];

    match.balls += 1;

    if (match.balls === 6) {
      match.balls = 0;
      match.overs += 1;
    }

    if (result === "W") {
      match.wickets += 1;
    } else {
      match.runs += result;
    }

    // Save every ball in SQLite
    try {
      db.prepare(`
        INSERT INTO match_balls (
          match_id,
          innings,
          batting_team,
          runs,
          wickets,
          overs,
          balls,
          last_ball
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        match.id,
        match.innings,
        match.battingTeam,
        match.runs,
        match.wickets,
        match.overs,
        match.balls,
        String(result)
      );

      console.log("Ball saved in database!");
    } catch (error) {
      console.error("Ball database save error:", error.message);
    }

    const currentMatch = { ...match };

    io.emit("scoreUpdate", {
      ...currentMatch,
      lastBall: result,
    });

    console.log("Ball update:", result, currentMatch);

    // First innings end
    if (match.innings === 1) {
      if (match.wickets === 10 || match.overs >= 50) {
        match.firstInningsRuns = match.runs;
        match.target = match.runs + 1;
        match.status = "INNINGS_BREAK";

        const commentary =
          `${match.team1} finish on ${match.firstInningsRuns}. ` +
          `${match.team2} need ${match.target} runs to win!`;

        io.emit("scoreUpdate", { ...match });
        io.emit("commentaryUpdate", commentary);

        console.log(commentary);
        return;
      }
    }

    // Second innings end
    if (match.innings === 2) {
      if (match.runs >= match.target) {
        finishMatch();
        return;
      }

      if (
        match.wickets === 10 ||
        (match.overs >= 50 && match.balls === 0)
      ) {
        finishMatch();
        return;
      }
    }

    // Commentary
    ballCounter++;

    let commentary;

    if (ballCounter % 4 === 0) {
      commentary = await generateAICommentary(result, {
        ...match,
      });
    } else {
      commentary = generateCommentary(result);
    }

    io.emit("commentaryUpdate", commentary);
    console.log("Commentary:", commentary);
  } finally {
    simulationRunning = false;
  }
}

// New ball every 3 seconds
setInterval(simulateBall, 3000);

// Start backend

const PORT = process.env.PORT || 4000;

server.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
});





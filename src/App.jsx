
import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import "./App.css";

const API_URL = "https://krikbuzz-live-api-19m5.onrender.com";
const socket = io(API_URL);

const INDIA_FLAG = "https://flagcdn.com/w160/in.png";
const AUSTRALIA_FLAG = "https://flagcdn.com/w160/au.png";

function App() {
  const [match, setMatch] = useState({
    runs: 186,
    wickets: 4,
    overs: 18,
    balls: 2,
    team1: "India",
    team2: "Australia",
    battingTeam: "India",
    innings: 1,
    firstInningsRuns: null,
    target: null,
    status: "LIVE",
    result: null,
  });

  const [recentBalls, setRecentBalls] = useState([]);
  const [commentary, setCommentary] = useState("Waiting for next ball...");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState("");
  const [chatMessages, setChatMessages] = useState([]);

  const [ballHistory, setBallHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  const [username, setUsername] = useState("");
  const [selectedWinner, setSelectedWinner] = useState("");
  const [predictionData, setPredictionData] = useState(null);
  const [predictionMessage, setPredictionMessage] = useState("");
  const [submittingPrediction, setSubmittingPrediction] = useState(false);

  const [leaderboard, setLeaderboard] = useState([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState("");

  // Load Ball History
  async function loadBallHistory() {
    try {
      const response = await fetch(
        `${API_URL}/api/matches/demo/balls`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not load ball history.");
      }

      setBallHistory(data.balls || []);
    } catch (error) {
      console.error("Ball history error:", error.message);
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => {
    loadBallHistory();

    const interval = setInterval(() => {
      loadBallHistory();
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  // Socket Connection and Live Updates
  useEffect(() => {
    const handleUpdate = (data) => {
      if (data.status === "FINISHED" && data.result) {
        setCommentary(data.result);
      }

      setMatch((previous) => {
        if (previous.innings !== data.innings) {
          setRecentBalls([]);
        }
        return data;
      });
    };

    const handleCommentary = (text) => setCommentary(text);
    const handleHistory = (messages) => setChatMessages(messages);

    const handleNewMessage = (newMessage) => {
      setChatMessages((prev) => {
        if (prev.some((item) => item.id === newMessage.id)) return prev;
        return [...prev, newMessage];
      });
    };

    socket.on("scoreUpdate", handleUpdate);
    socket.on("commentaryUpdate", handleCommentary);
    socket.on("chatHistory", handleHistory);
    socket.on("newMessage", handleNewMessage);

    const handleChatError = (data) => {
      alert(data.message);
    };

    socket.on("chatError", handleChatError);

    return () => {
      socket.off("scoreUpdate", handleUpdate);
      socket.off("commentaryUpdate", handleCommentary);
      socket.off("chatHistory", handleHistory);
      socket.off("newMessage", handleNewMessage);
      socket.off("chatError", handleChatError);
    };
  }, []);

  // Recent Ball Updates
  useEffect(() => {
    const handleBallUpdate = (data) => {
      if (data.lastBall !== undefined) {
        setRecentBalls((prev) =>
          [String(data.lastBall), ...prev].slice(0, 12)
        );
      }
    };

    socket.on("scoreUpdate", handleBallUpdate);

    return () => {
      socket.off("scoreUpdate", handleBallUpdate);
    };
  }, []);

  // Load Predictions
  async function loadPredictions(name = username) {
    try {
      const url = name.trim()
        ? `${API_URL}/api/predictions?username=${encodeURIComponent(name.trim())}`
        : `${API_URL}/api/predictions`;

      const response = await fetch(url);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not load predictions.");
      }

      setPredictionData(data);
    } catch (error) {
      console.error("Prediction loading error:", error.message);
    }
  }

  useEffect(() => {
    loadPredictions();
  }, [username, match.status]);

  // Submit Prediction
  async function submitPrediction() {
    const name = username.trim();

    if (!name) {
      setPredictionMessage("Please enter your username.");
      return;
    }

    if (!selectedWinner) {
      setPredictionMessage("Please select a team.");
      return;
    }

    setSubmittingPrediction(true);
    setPredictionMessage("");

    try {
      const response = await fetch(
        `${API_URL}/api/predictions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username: name,
            predictedWinner: selectedWinner,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Prediction failed.");
      }

      setPredictionMessage("Prediction submitted successfully!");
      await loadPredictions(name);
      loadLeaderboard();
    } catch (error) {
      setPredictionMessage(error.message);
      await loadPredictions(name);
    } finally {
      setSubmittingPrediction(false);
    }
  }

  // Load Dynamic Leaderboard
  async function loadLeaderboard() {
    try {
      const response = await fetch(
        `${API_URL}/api/leaderboard`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not load leaderboard.");
      }

      setLeaderboard(data.leaderboard || []);
      setLeaderboardError("");
    } catch (error) {
      console.error("Leaderboard error:", error.message);
      setLeaderboardError("Could not load leaderboard. Check backend.");
    } finally {
      setLeaderboardLoading(false);
    }
  }

  useEffect(() => {
    loadLeaderboard();

    const interval = setInterval(() => {
      loadLeaderboard();
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const totalOvers = match.overs + match.balls / 6;

  const runRate =
    totalOvers > 0
      ? (match.runs / totalOvers).toFixed(2)
      : "0.00";

  const runsRequired =
    match.target !== null
      ? Math.max(match.target - match.runs, 0)
      : null;

  const remainingBalls = Math.max(
    300 - (match.overs * 6 + match.balls),
    0
  );

  const oversRemaining =
    `${Math.floor(remainingBalls / 6)}.${remainingBalls % 6}`;

  const requiredRunRate =
    runsRequired !== null && remainingBalls > 0
      ? (runsRequired / (remainingBalls / 6)).toFixed(2)
      : "0.00";

  const isSecondInnings = match.innings === 2;
  const isFinished = match.status === "FINISHED";
  const isInningsBreak = match.status === "INNINGS_BREAK";

  // Send Fan Chat Message
  function sendMessage() {
    const text = message.trim();
    const chatUsername = username.trim() || "Cricket Fan";

    if (!text) return;

    if (!socket.connected) {
      alert("Chat server is not connected. Please try again.");
      return;
    }

    socket.emit("sendMessage", {
      text: text,
      username: chatUsername,
    });

    setMessage("");
  }

  // Ask Gemini AI
  async function askQuestion() {
    const userQuestion = question.trim();

    if (!userQuestion || asking) return;

    setAsking(true);
    setAnswer("");

    try {
      const response = await fetch(`${API_URL}/api/ask`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ question: userQuestion }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to get AI answer.");
      }

      setAnswer(data.answer || "AI did not return an answer.");
      setQuestion("");
    } catch (error) {
      setAnswer(error.message || "Could not connect to AI server.");
    } finally {
      setAsking(false);
    }
  }

  const targetBoxStyle = {
    color: "#ffffff",
    background: "rgba(255,255,255,0.08)",
    padding: "18px",
    borderRadius: "12px",
    textAlign: "center",
  };

  return (
    <div className="website">
      <header className="topbar">
        <div className="brand">
          🏏 KRIK<span>BUZZ</span>
        </div>

        <nav>
          <a href="#home">Home</a>
          <a href="#score">Live Scores</a>
          <a href="#commentary">Commentary</a>
          <a href="#history">Ball History</a>
          <a href="#predictions">Predictions</a>
          <a href="#fans">Top Fans</a>
          <a href="#chat">Fan Chat</a>
        </nav>

        <span className="live-indicator">
          {isFinished ? "● FINISHED" : "● LIVE"}
        </span>
      </header>

      <main className="main-content" id="home">
        <div className="page-heading">
          <div>
            <p className="eyebrow">CRICKET MATCH CENTRE</p>
            <h1>Live Cricket Dashboard</h1>
            <p className="subheading">
              Every ball. Every moment. Every fan.
            </p>
          </div>

          <span className="live-badge">
            {isFinished ? "MATCH FINISHED" : "● LIVE MATCH"}
          </span>
        </div>

        {/* LIVE SCOREBOARD */}
        <section className="scoreboard" id="score">
          <div className="scoreboard-top">
            <span>ONE DAY INTERNATIONAL · 50 OVERS</span>
            <span className="green">● {match.status}</span>
          </div>

          <div className="teams">
            <div className="team">
              <div className="team-flag">
                <img
                  src={INDIA_FLAG}
                  alt="India Flag"
                  className="country-flag"
                />
              </div>

              <h2>{match.team1}</h2>
              <p>India</p>

              {match.battingTeam === match.team1 && !isFinished && (
                <strong className="green">🏏 BATTING</strong>
              )}
            </div>

            <div className="score-center">
              <p className="vs-text">VS</p>
              <h1>{match.runs}/{match.wickets}</h1>
              <p>OVERS {match.overs}.{match.balls}</p>

              <span className="innings-label">
                {isFinished
                  ? "MATCH FINISHED"
                  : isInningsBreak
                  ? "INNINGS BREAK"
                  : `INNINGS ${match.innings}`}
              </span>
            </div>

            <div className="team">
              <div className="team-flag">
                <img
                  src={AUSTRALIA_FLAG}
                  alt="Australia Flag"
                  className="country-flag"
                />
              </div>

              <h2>{match.team2}</h2>
              <p>Australia</p>

              {match.battingTeam === match.team2 && !isFinished && (
                <strong className="green">🏏 BATTING</strong>
              )}
            </div>
          </div>

          <div className="score-stats">
            <div>
              <span>RUN RATE</span>
              <strong>{runRate}</strong>
            </div>

            <div>
              <span>WICKETS</span>
              <strong>{match.wickets}/10</strong>
            </div>

            <div>
              <span>OVERS</span>
              <strong>{match.overs}.{match.balls}</strong>
            </div>
          </div>

          {isSecondInnings && match.target !== null && (
            <div className="target-box" style={targetBoxStyle}>
              <h2>🎯 Target: {match.target} Runs</h2>

              {isFinished ? (
                <p>Match completed!</p>
              ) : (
                <>
                  <p>
                    {match.battingTeam} need {runsRequired} runs to win.
                  </p>
                  <p>Required Run Rate: {requiredRunRate}</p>
                  <p>Overs Remaining: {oversRemaining}</p>
                </>
              )}
            </div>
          )}

          {match.innings === 1 && (
            <div className="target-box" style={targetBoxStyle}>
              <h2>🏏 First Innings</h2>
              <p>{match.battingTeam} are batting.</p>
              <p>Maximum 50 overs.</p>
            </div>
          )}

          {match.firstInningsRuns !== null && (
            <div className="target-box" style={targetBoxStyle}>
              <h2>📋 First Innings Summary</h2>
              <p>
                {match.team1}: {match.firstInningsRuns} runs
              </p>
              <p>
                {match.team2} Target: {match.target}
              </p>
            </div>
          )}

          {isFinished && (
            <div className="target-box" style={targetBoxStyle}>
              <h2>🏆 Match Finished</h2>
              <p>{commentary}</p>
            </div>
          )}
        </section>

        <div className="content-grid">
          <div className="left-column">

            {/* FAN PREDICTIONS */}
            <section className="panel" id="predictions">
              <div className="panel-heading">
                <h2>🏆 Predict the Winner</h2>
                <span className="green">FAN PREDICTIONS</span>
              </div>

              <p>
                Choose your winning team and earn 10 points for a
                correct prediction!
              </p>

              <label className="prediction-label">
                Your Username
              </label>

              <input
                className="ai-input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                maxLength={30}
                disabled={!!predictionData?.myPrediction}
              />

              <div className="prediction-teams">
                <button
                  type="button"
                  className={`prediction-team ${
                    selectedWinner === "India" ? "selected" : ""
                  }`}
                  onClick={() => setSelectedWinner("India")}
                  disabled={isFinished || !!predictionData?.myPrediction}
                >
                  <img
                    src={INDIA_FLAG}
                    alt="India Flag"
                    className="country-flag-small"
                  />
                  India
                </button>

                <button
                  type="button"
                  className={`prediction-team ${
                    selectedWinner === "Australia" ? "selected" : ""
                  }`}
                  onClick={() => setSelectedWinner("Australia")}
                  disabled={isFinished || !!predictionData?.myPrediction}
                >
                  <img
                    src={AUSTRALIA_FLAG}
                    alt="Australia Flag"
                    className="country-flag-small"
                  />
                  Australia
                </button>
              </div>

              <button
                className="ai-button"
                type="button"
                onClick={submitPrediction}
                disabled={
                  submittingPrediction ||
                  isFinished ||
                  !!predictionData?.myPrediction
                }
              >
                {submittingPrediction
                  ? "Submitting..."
                  : predictionData?.myPrediction
                  ? "Prediction Submitted"
                  : isFinished
                  ? "Predictions Closed"
                  : "Submit Prediction"}
              </button>

              {predictionMessage && (
                <p className="prediction-message">
                  {predictionMessage}
                </p>
              )}

              {predictionData?.myPrediction && (
                <div className="prediction-result">
                  <h3>🎯 Your Prediction</h3>
                  <p>
                    Predicted Winner:{" "}
                    <strong>
                      {predictionData.myPrediction.predicted_winner}
                    </strong>
                  </p>

                  {isFinished && (
                    <>
                      <p>
                        Result:{" "}
                        <strong>
                          {predictionData.myPrediction.is_correct === 1
                            ? "Correct!"
                            : predictionData.myPrediction.is_correct === 0
                            ? "Incorrect"
                            : "Match tied"}
                        </strong>
                      </p>

                      <h2>
                        ⭐ {predictionData.myPrediction.points} Points
                      </h2>
                    </>
                  )}
                </div>
              )}

              <div className="prediction-counts">
                <h3>📊 Fan Predictions</h3>

                <p>
                  <img
                    src={INDIA_FLAG}
                    alt="India Flag"
                    className="country-flag-small"
                  />
                  India:{" "}
                  <strong>
                    {predictionData?.predictions?.find(
                      (item) => item.predicted_winner === "India"
                    )?.total || 0}
                  </strong>
                </p>

                <p>
                  <img
                    src={AUSTRALIA_FLAG}
                    alt="Australia Flag"
                    className="country-flag-small"
                  />
                  Australia:{" "}
                  <strong>
                    {predictionData?.predictions?.find(
                      (item) => item.predicted_winner === "Australia"
                    )?.total || 0}
                  </strong>
                </p>

                <p>
                  Total Predictions:{" "}
                  <strong>
                    {predictionData?.totalPredictions ?? 0}
                  </strong>
                </p>
              </div>

              {isFinished && predictionData?.result && (
                <p className="coming-note">
                  🏆 Match Result: {predictionData.result}
                </p>
              )}
            </section>

            {/* RECENT BALLS */}
            <section className="panel">
              <div className="panel-heading">
                <h2>⚡ Recent Balls</h2>
                <span className="green">LIVE UPDATES</span>
              </div>

              <div className="ball-list">
                {recentBalls.length ? (
                  recentBalls.map((ball, index) => (
                    <span
                      key={index}
                      className={`ball ${
                        ball === "W"
                          ? "wicket"
                          : ball === "4" || ball === "6"
                          ? "boundary"
                          : ""
                      }`}
                    >
                      {ball}
                    </span>
                  ))
                ) : (
                  <p>Waiting for ball updates...</p>
                )}
              </div>
            </section>

            {/* BALL-BY-BALL MATCH HISTORY */}
            <section className="panel" id="history">
              <div className="panel-heading">
                <h2>📜 Ball-by-Ball Match History</h2>
                <span className="green">SQLITE DATABASE</span>
              </div>

              {historyLoading ? (
                <p>Loading match history...</p>
              ) : ballHistory.length > 0 ? (
                <>
                  <p className="coming-note">
                    Total Balls Recorded: {ballHistory.length}
                  </p>

                  <div className="ball-history-list">
                    {[...ballHistory].reverse().map((ball) => (
                      <div
                        className="insight-item"
                        key={ball.id}
                      >
                        <span>
                          Innings {ball.innings} · {ball.batting_team}
                        </span>

                        <strong>
                          {ball.overs}.{ball.balls} · {ball.last_ball}
                        </strong>

                        <small>
                          Score: {ball.runs}/{ball.wickets}
                        </small>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="empty-text">
                  No ball history available yet.
                </p>
              )}

              <button
                className="ai-button"
                type="button"
                onClick={loadBallHistory}
              >
                Refresh Match History
              </button>
            </section>

            {/* COMMENTARY */}
            <section className="panel" id="commentary">
              <div className="panel-heading">
                <h2>🎙 Match Commentary</h2>
                <span className="green">LIVE</span>
              </div>

              <div className="commentary-box">
                <span>🏏</span>
                <div>
                  <small>LATEST BALL UPDATE</small>
                  <p>{commentary}</p>
                </div>
              </div>
            </section>

            {/* DYNAMIC LEADERBOARD */}
            <section className="panel" id="fans">
              <div className="panel-heading">
                <h2>🏆 Top Fans Leaderboard</h2>
                <span className="green">LIVE RANKINGS</span>
              </div>

              {leaderboardLoading ? (
                <p>Loading leaderboard...</p>
              ) : leaderboardError ? (
                <p className="prediction-message">{leaderboardError}</p>
              ) : leaderboard.length > 0 ? (
                <div className="leaderboard-list">
                  {leaderboard.map((fan, index) => (
                    <div className="fan-row" key={fan.username}>
                      <span>
                        {index === 0
                          ? "🥇"
                          : index === 1
                          ? "🥈"
                          : index === 2
                          ? "🥉"
                          : `#${index + 1}`}
                      </span>

                      <div className="fan-details">
                        <strong>{fan.username}</strong>
                        <small>
                          {fan.correctPredictions ?? 0} correct ·{" "}
                          {fan.totalPredictions} predictions
                        </small>
                      </div>

                      <strong className="fan-points">
                        {fan.totalPoints ?? 0} pts
                      </strong>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="empty-text">
                  No leaderboard entries yet. Submit a prediction to join!
                </p>
              )}

              <p className="coming-note">
                Leaderboard refreshes every 5 seconds.
              </p>
            </section>

            {/* FAN CHAT */}
            <section className="panel" id="chat">
              <div className="panel-heading">
                <h2>💬 Fan Chat</h2>
                <span className="green">REAL-TIME CHAT</span>
              </div>

              <div className="chat-messages">
                {chatMessages.length ? (
                  chatMessages.map((item) => (
                    <div className="chat-message" key={item.id}>
                      <strong>{item.name}</strong>
                      <p>{item.text}</p>
                      {item.time && <small>{item.time}</small>}
                    </div>
                  ))
                ) : (
                  <p className="empty-text">
                    No messages yet. Start the conversation!
                  </p>
                )}
              </div>

              <div className="chat-input">
                <input
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") sendMessage();
                  }}
                  placeholder="Share your match reaction..."
                  maxLength={300}
                />

                <button type="button" onClick={sendMessage}>
                  Send
                </button>
              </div>

              <p className="coming-note">
                Real-time community chat • Demo
              </p>
            </section>
          </div>

          <aside className="right-column">
            {/* MATCH INSIGHTS */}
            <section className="panel">
              <h2>📊 Match Insights</h2>

              <div className="insight-item">
                <span>Batting Team</span>
                <strong>{match.battingTeam}</strong>
              </div>

              <div className="insight-item">
                <span>Innings</span>
                <strong>{match.innings}/2</strong>
              </div>

              <div className="insight-item">
                <span>Total Runs</span>
                <strong>{match.runs}</strong>
              </div>

              <div className="insight-item">
                <span>Run Rate</span>
                <strong>{runRate}</strong>
              </div>

              <div className="insight-item">
                <span>Wickets Lost</span>
                <strong>{match.wickets}</strong>
              </div>

              <div className="insight-item">
                <span>Last Ball</span>
                <strong>{recentBalls[0] ?? "-"}</strong>
              </div>
            </section>

            {/* ASK THE MATCH */}
            <section className="panel ai-panel">
              <div className="panel-heading">
                <h2>🤖 Ask the Match</h2>
              </div>

              <p>
                Ask questions about the live match and get AI-powered insights.
              </p>

              <input
                className="ai-input"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") askQuestion();
                }}
                placeholder="Who is winning?"
                maxLength={300}
                disabled={asking}
              />

              <button
                className="ai-button"
                onClick={askQuestion}
                disabled={asking || !question.trim()}
              >
                {asking ? "Thinking..." : "Ask Match AI"}
              </button>

              {answer && (
                <div className="commentary-box">
                  <span>🤖</span>
                  <div>
                    <small>AI MATCH ANSWER</small>
                    <p>{answer}</p>
                  </div>
                </div>
              )}

              <p className="coming-note">
                Powered by Gemini AI.
              </p>
            </section>

            {/* CRICKET FANS */}
            <section className="panel fan-panel">
              <h2>💙 Cricket Fans</h2>
              <p>
                Celebrate every boundary and wicket together.
              </p>
              <div className="fan-icons">👤 👤 👤 👤</div>
              <span className="green">Together for Cricket!</span>
            </section>
          </aside>
        </div>

        <footer>
          <div className="brand">
            🏏 KRIK<span>BUZZ</span>
          </div>
          <p>Real-Time Cricket. Smarter Insights.</p>
          <small>© 2026 Krikbuzz Live</small>
        </footer>
      </main>
    </div>
  );
}

export default App;



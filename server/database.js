const Database = require("better-sqlite3");
const path = require("path");

const db = new Database(path.join(__dirname, "krikbuzz.db"));

db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS predictions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    match_id TEXT NOT NULL DEFAULT 'demo',
    username TEXT NOT NULL,
    predicted_winner TEXT NOT NULL,
    is_correct INTEGER DEFAULT NULL,
    points INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_predictions_match_user
  ON predictions(match_id, username);

  CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    match_id TEXT NOT NULL DEFAULT 'demo',
    username TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS match_balls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id TEXT NOT NULL DEFAULT 'demo',
  innings INTEGER NOT NULL,
  batting_team TEXT NOT NULL,
  runs INTEGER NOT NULL,
  wickets INTEGER NOT NULL,
  overs INTEGER NOT NULL,
  balls INTEGER NOT NULL,
  last_ball TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
`);

module.exports = db;


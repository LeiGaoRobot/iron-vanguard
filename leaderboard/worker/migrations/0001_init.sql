-- Iron Vanguard leaderboard schema. One row per (board, player): a player keeps only their best entry.
CREATE TABLE scores (
  board     TEXT    NOT NULL,           -- daily@YYYY-MM-DD.<diff> or <mission>.<diff>
  pid       TEXT    NOT NULL,           -- random 32-hex id made by the client at opt-in
  name      TEXT    NOT NULL,
  time      REAL    NOT NULL,           -- seconds, lower is better
  dmg_taken INTEGER NOT NULL,           -- tie-break
  kills     INTEGER NOT NULL,
  shots     INTEGER NOT NULL,
  hits      INTEGER NOT NULL,
  dmg_dealt INTEGER NOT NULL,
  hp_k      REAL    NOT NULL,
  rank      TEXT    NOT NULL,
  mods      TEXT    NOT NULL,           -- JSON array
  frame     TEXT    NOT NULL,
  r         TEXT    NOT NULL,
  l         TEXT    NOT NULL,
  s         TEXT    NOT NULL,
  ver       TEXT    NOT NULL,
  at        INTEGER NOT NULL,           -- unix seconds of the run that set this entry
  PRIMARY KEY (board, pid)
);
CREATE INDEX scores_order ON scores (board, time, dmg_taken, at);
CREATE INDEX scores_pid ON scores (pid);

-- rate limiting: one row per accepted request; bucket is 'p:<pid>' or 'i:<salted ip hash>' (raw IPs are never stored)
CREATE TABLE hits (bucket TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX hits_bucket ON hits (bucket, at);

-- banned player ids (admin)
CREATE TABLE bans (pid TEXT PRIMARY KEY, at INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS counters (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  total INTEGER NOT NULL,
  PRIMARY KEY (day, event)
);

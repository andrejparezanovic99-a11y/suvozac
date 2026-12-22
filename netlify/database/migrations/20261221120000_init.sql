-- Suvozač: profili vozača, deonice i izmerena vremena

CREATE TABLE profiles (
  user_id     TEXT PRIMARY KEY,                 -- id korisnika iz Netlify Identity
  nickname    TEXT NOT NULL UNIQUE,
  car         TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- kind: 'regularity' = javni put, pobeđuje onaj ko je najbliži zadatom vremenu
--       'closed'     = zatvorena staza / zatvoren put na trci, pobeđuje najbrže vreme
CREATE TABLE stages (
  id           SERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  description  TEXT,
  kind         TEXT NOT NULL CHECK (kind IN ('regularity', 'closed')),
  target_kmh   INTEGER CHECK (target_kmh IS NULL OR (target_kmh BETWEEN 10 AND 130)),
  coords       JSONB NOT NULL,                  -- [[lat, lng], ...]
  length_m     INTEGER NOT NULL,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_by   TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at  TIMESTAMPTZ
);
CREATE INDEX stages_status_idx ON stages (status);

CREATE TABLE runs (
  id          SERIAL PRIMARY KEY,
  stage_id    INTEGER NOT NULL REFERENCES stages(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
  time_ms     INTEGER NOT NULL CHECK (time_ms > 0),
  diff_ms     INTEGER,                          -- regularnost: |vreme - zadato vreme|
  avg_kmh     REAL,
  max_kmh     REAL,
  jump        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX runs_stage_idx ON runs (stage_id);
CREATE INDEX runs_user_idx ON runs (user_id);

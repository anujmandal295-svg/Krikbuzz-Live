const { Pool } = require('pg');
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing from .env');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, max: 10, idleTimeoutMillis: 30000, connectionTimeoutMillis: 10000 });
async function initDb() {
  await pool.query(`CREATE TABLE IF NOT EXISTS users (id BIGSERIAL PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'fan' CHECK (role IN ('fan','admin')), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
  CREATE TABLE IF NOT EXISTS matches (id BIGSERIAL PRIMARY KEY, match_id TEXT NOT NULL UNIQUE, title TEXT NOT NULL, team_a TEXT NOT NULL, team_b TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'LIVE', innings INTEGER NOT NULL DEFAULT 1, current_over INTEGER NOT NULL DEFAULT 0, current_ball INTEGER NOT NULL DEFAULT 0, next_seq BIGINT NOT NULL DEFAULT 1, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
  CREATE TABLE IF NOT EXISTS balls (id BIGSERIAL PRIMARY KEY, match_id TEXT NOT NULL REFERENCES matches(match_id) ON DELETE CASCADE, seq BIGINT NOT NULL, innings INTEGER NOT NULL, over_no INTEGER NOT NULL, ball_no INTEGER NOT NULL, batter TEXT, bowler TEXT, runs INTEGER NOT NULL DEFAULT 0, extras INTEGER NOT NULL DEFAULT 0, extra_type TEXT, is_legal BOOLEAN NOT NULL DEFAULT TRUE, wicket BOOLEAN NOT NULL DEFAULT FALSE, wicket_type TEXT, commentary TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE(match_id,seq));
  CREATE INDEX IF NOT EXISTS balls_match_seq_idx ON balls(match_id,seq);
  CREATE TABLE IF NOT EXISTS predictions (id BIGSERIAL PRIMARY KEY, match_id TEXT NOT NULL REFERENCES matches(match_id) ON DELETE CASCADE, user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE, innings INTEGER NOT NULL, over_no INTEGER NOT NULL, bucket TEXT NOT NULL CHECK(bucket IN ('0-5','6-10','11+')), points INTEGER NOT NULL DEFAULT 0, scored BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE(match_id,user_id,innings,over_no));
  CREATE TABLE IF NOT EXISTS chat (id BIGSERIAL PRIMARY KEY, match_id TEXT NOT NULL REFERENCES matches(match_id) ON DELETE CASCADE, user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, text TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());`);
  await pool.query(`INSERT INTO matches(match_id,title,team_a,team_b,status) VALUES('demo','Krikbuzz Live · Demo Match','India','Australia','LIVE') ON CONFLICT(match_id) DO NOTHING`);
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const exists = await pool.query('SELECT id FROM users WHERE email=$1',[process.env.ADMIN_EMAIL.toLowerCase()]);
    if (!exists.rowCount) { const bcrypt=require('bcryptjs'); const hash=await bcrypt.hash(process.env.ADMIN_PASSWORD,12); await pool.query("INSERT INTO users(name,email,password_hash,role) VALUES('Match Admin',$1,$2,'admin')",[process.env.ADMIN_EMAIL.toLowerCase(),hash]); }
  }
}
module.exports={pool,initDb};

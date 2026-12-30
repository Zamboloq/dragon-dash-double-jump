CREATE TABLE public.high_scores (
  id uuid PRIMARY KEY,
  nickname text NOT NULL CHECK (char_length(nickname) BETWEEN 2 AND 20 AND nickname = btrim(nickname) AND nickname !~ '[<>[:cntrl:]]'),
  score integer NOT NULL CHECK (score BETWEEN 1 AND 1000000),
  coins integer NOT NULL CHECK (coins BETWEEN 0 AND 100000),
  difficulty text NOT NULL CHECK (difficulty IN ('easy','normal','hard')),
  level integer NOT NULL CHECK (level BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.high_scores TO anon, authenticated;
GRANT ALL ON public.high_scores TO service_role;
ALTER TABLE public.high_scores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public leaderboard reads" ON public.high_scores FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Guest run submissions" ON public.high_scores FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE INDEX high_scores_rank_idx ON public.high_scores (score DESC, created_at ASC, id ASC);
CREATE INDEX high_scores_difficulty_rank_idx ON public.high_scores (difficulty, score DESC, created_at ASC, id ASC);
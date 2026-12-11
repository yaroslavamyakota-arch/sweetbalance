CREATE TABLE IF NOT EXISTS app_user (
  user_id BIGSERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('user','nutritionist')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS recipe (
  recipe_id BIGSERIAL PRIMARY KEY,
  author_id BIGINT NOT NULL REFERENCES app_user(user_id) ON DELETE RESTRICT,
  title VARCHAR(180) NOT NULL,
  slug VARCHAR(200) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  category VARCHAR(60) NOT NULL,
  diabetes_types TEXT[] NOT NULL DEFAULT ARRAY['type1','type2','gestational']::TEXT[],
  prep_minutes INTEGER NOT NULL CHECK (prep_minutes > 0),
  servings INTEGER NOT NULL DEFAULT 4 CHECK (servings > 0),
  calories NUMERIC(7,1) NOT NULL CHECK (calories >= 0),
  protein NUMERIC(7,1) NOT NULL CHECK (protein >= 0),
  fat NUMERIC(7,1) NOT NULL CHECK (fat >= 0),
  carbs NUMERIC(7,1) NOT NULL CHECK (carbs >= 0),
  gi NUMERIC(5,1),
  xe NUMERIC(5,2),
  image_path TEXT NOT NULL,
  instructions TEXT[] NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'approved' CHECK (status IN ('pending','approved','rework')),
  moderation_note TEXT,
  reviewed_by BIGINT REFERENCES app_user(user_id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS ingredient (
  ingredient_id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS recipe_ingredient (
  recipe_ingredient_id BIGSERIAL PRIMARY KEY,
  recipe_id BIGINT NOT NULL REFERENCES recipe(recipe_id) ON DELETE CASCADE,
  ingredient_id BIGINT NOT NULL REFERENCES ingredient(ingredient_id),
  quantity NUMERIC(9,2) NOT NULL CHECK (quantity > 0),
  unit VARCHAR(30) NOT NULL,
  UNIQUE(recipe_id, ingredient_id)
);
CREATE TABLE IF NOT EXISTS rating (
  rating_id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES app_user(user_id) ON DELETE CASCADE,
  recipe_id BIGINT NOT NULL REFERENCES recipe(recipe_id) ON DELETE CASCADE,
  value SMALLINT NOT NULL CHECK (value BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, recipe_id)
);
CREATE TABLE IF NOT EXISTS comment (
  comment_id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES app_user(user_id) ON DELETE CASCADE,
  recipe_id BIGINT NOT NULL REFERENCES recipe(recipe_id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(trim(body)) > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_recipe_status_created ON recipe(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recipe_diabetes ON recipe USING GIN(diabetes_types);
CREATE INDEX IF NOT EXISTS idx_ingredient_name ON ingredient(name);
CREATE INDEX IF NOT EXISTS idx_recipe_ingredient_ingredient ON recipe_ingredient(ingredient_id, recipe_id);
CREATE INDEX IF NOT EXISTS idx_comment_recipe ON comment(recipe_id, created_at DESC);

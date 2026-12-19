CREATE TABLE IF NOT EXISTS app_data (
  project TEXT NOT NULL,
  name TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (project, name)
) WITHOUT ROWID;

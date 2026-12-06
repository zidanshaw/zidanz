# Optional portfolio API

The portfolio frontend is a static site. It reads project cards directly from `data/projects.json` and does not require this API to run.

This FastAPI service is an optional alternative for deployments that need a database-backed project endpoint. It initializes a local SQLite database from the same JSON catalogue when the application starts.

## Run locally

From the repository root:

```bash
python -m venv .venv
. .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload
```

The API provides:

- `GET /api/health` for a health check.
- `GET /api/projects` for the project catalogue.

The SQLite database is generated at `backend/portfolio.db` on startup. It is runtime data and does not need to be committed.

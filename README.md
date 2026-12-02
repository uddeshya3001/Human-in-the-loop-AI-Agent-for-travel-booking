# AI Travel Agent: Human-in-the-Loop

An LLM drafts a travel plan and a human reviews it before anything runs. The workflow is a
[LangGraph](https://github.com/langchain-ai/langgraph) graph that pauses at an approval step.
You can edit, approve or reject the plan, and only approved plans run the (mock) flight, hotel,
car-rental and activity searches.

- **Backend:** FastAPI + LangGraph + SQLAlchemy (SQLite)
- **Frontend:** React 19 + Vite + Tailwind CSS v4

## How it works

```
 describe trip ──► plan (LLM → JSON) ──► review: edit / approve / reject ──► searches run ──► pick options + live budget
```

- **Describe:** free text or a structured form (route, dates, budget, interests).
- **Review & approve:** the plan is shown as editable cards with a budget split, plus an
  "Edit as JSON" mode. Nothing runs until you approve.
- **Choose options:** select a flight, hotel and car, plus any number of activities. A
  budget tracker updates as you go, and you can save your selections.
- **My trips:** filter and sort your trips, resume drafts, reopen results, delete.

> The search tools return generated sample data. They do not call real booking APIs.

## Setup

Requires Python 3.10+ and Node.js 20.19+ or 22.12+ (needed by Vite 8).

```bash
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# bash (Windows):     source .venv/Scripts/activate
# Linux/macOS:        source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
cd frontend && npm install
```

Put an LLM key in `.env`. Groq is used when its key is set, otherwise OpenAI:

```
GROQ_API_key=gsk_...          # Groq, default model openai/gpt-oss-20b
OPENAI_API_KEY=sk-...         # fallback, default model gpt-4o-mini
```

Optionally override the model with `GROQ_MODEL` or `OPENAI_MODEL`.

## Run

Start the API and the frontend in two terminals:

```bash
# 1. API (http://127.0.0.1:8000, docs at /docs)
uvicorn api.main:create_app --factory --reload --host 127.0.0.1 --port 8000

# 2. Frontend (http://localhost:5173)
cd frontend
npm run dev
```

The Vite dev server proxies `/api` to the backend, so open http://localhost:5173.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Health and which LLM provider is active |
| POST | `/api/plans` | Draft a plan from `{ "request": "..." }` (pauses for approval) |
| GET | `/api/plans` | List your trips (`?status=draft\|executed\|rejected`) |
| GET | `/api/plans/{thread_id}` | Trip detail, including results and selections |
| POST | `/api/plans/{thread_id}/approve` | Approve, optionally with an edited `{ "plan": {...} }` |
| POST | `/api/plans/{thread_id}/reject` | Reject the plan |
| PUT | `/api/plans/{thread_id}/selections` | Save chosen options; the server computes the total |
| DELETE | `/api/plans/{thread_id}` | Delete a trip |

Requests need an `X-Session-Id` header, which the frontend generates and stores per browser.

## Development

```bash
pip install -r requirements-dev.txt
python -m pytest            # no API key or network needed
python -m ruff check .
cd frontend && npm run build
```

## Project structure

```
api/                 FastAPI app and request/response models
graph/               LangGraph state, nodes and builder
models/schemas.py    Pydantic plan models
tools/               Mock search tools and the TOOLS registry
database/            SQLAlchemy models and CRUD (SQLite)
config/settings.py   Model, budget and option-count constants
utils/               LLM client and helpers
frontend/            React app (pages, components, API client)
tests/               Pytest suite
```

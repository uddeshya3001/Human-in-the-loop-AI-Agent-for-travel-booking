# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Overview

**AI Travel Agent**: an LLM drafts a trip plan, a human reviews/edits/approves it, and only
then do the (mock) searches run. Backend: FastAPI + LangGraph (`api/`, `graph/`). Frontend:
React + Vite + Tailwind v4 (`frontend/`).

Data flow:

1. `POST /api/plans {request}` → graph runs `plan` node (`graph/nodes.py::make_plan`): the LLM
   (`utils/llm.py`; Groq if `GROQ_API_key` is set, else OpenAI) returns JSON, validated by pydantic `TravelPlan` (`models/schemas.py`),
   saved as a `draft` row. LLM/validation failures set `state["plan_error"]` → API returns 502.
2. `approve` node calls LangGraph `interrupt({"plan": plan})`; the graph pauses.
3. `POST /api/plans/{thread_id}/approve {plan?}` validates the (edited) plan, stores it, and
   resumes with `Command(resume={"approved": True, "edited_plan": plan})`.
   `POST .../reject` resumes with `{"approved": False, "edited_plan": None}`.
4. `execute` node runs each `tool_calls[i]` via the `TOOLS` registry, stores results,
   marks the plan `executed` / `rejected`.
5. `PUT .../selections` stores the user's picks; the server computes `total_cost`.

Graph: `START -> plan -> approve -> execute -> END`, compiled with in-memory `MemorySaver`
(`graph/builder.py`). Nodes read `thread_id` and `session_id` from
`config["configurable"]`, not from any UI state.

## Setup and commands

PowerShell (Windows):

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt -r requirements-dev.txt
Copy-Item .env.example .env   # then fill in GROQ_API_key and/or OPENAI_API_KEY
cd frontend; npm install; cd ..
```

Run (two terminals):

```bash
uvicorn api.main:create_app --factory --reload --host 127.0.0.1 --port 8000
cd frontend && npm run dev          # http://localhost:5173, proxies /api -> :8000
```

Tests, lint, build:

```bash
python -m pytest                    # no network, no API key, temp DBs only
python -m ruff check .
cd frontend && npm run build
```

## Directory map

- `api/main.py`: FastAPI app factory `create_app(graph=None)`, all `/api` routes, session scoping.
- `api/schemas.py`: request/response models (`PlanSummary`, `PlanDetail`, ...).
- `graph/`: `state.py` (State TypedDict), `nodes.py` (plan/approve/execute), `builder.py`.
- `models/schemas.py`: pydantic `TravelPlan`, `ToolCall`, option models.
- `tools/`: **mock** search tools (flights, hotels, cars, activities) + `TOOLS` registry.
- `database/`: SQLAlchemy engine (`db.py`, SQLite at `data/travel_agent.db`), models, CRUD.
- `config/settings.py`: LLM model/temperature, budget limits, option counts, date formats.
- `utils/`: `llm.py` (provider selection `get_provider()`, `call_llm`, `parse_json_response`), `helpers.py`.
- `frontend/src/`: `api.js` (fetch client + session id), `helpers/format.js` (money/dates,
  per-tool metadata `TOOLS` incl. cost field), `components/`, `pages/` (`NewTrip`, `Trip`
  = review/results/rejected by status, `MyTrips`).
- `tests/`: pytest suite; `test_api.py` is end-to-end with a fake LLM.

## API conventions

- Every `/api/plans*` call needs header `X-Session-Id` (frontend stores a UUID in
  localStorage). Plans of another session return **404**. Plans are addressed by `thread_id`.
- Approve/reject only from status `draft`, else **409**. Invalid edited plan → **422**.
- Endpoints are plain `def` (blocking LLM/graph calls run in the threadpool).
- Cost per category must match in `api/main.py::COST_FIELD` and `frontend/src/helpers/format.js::TOOLS`
  (flights `price_usd`, hotels/cars `total_usd`, activities `price_usd`).

## Conventions

- **Adding a tool:** function in `tools/<name>.py`, register in `TOOLS`, add its JSON shape to
  `PLAN_PROMPT` in `graph/nodes.py`, add `COST_FIELD` entry, add metadata in
  `frontend/src/helpers/format.js` and a renderer case in `components/OptionCard.jsx`, add tests.
- Tool names in the prompt **must** match `TOOLS` keys; arg names must match the function signature.
- Tools return `{"tool": "<name>", "results": [...]}`. Keep mock tools deterministic.
- Constants belong in `config/settings.py`. Pydantic v2 APIs only.
- Database CRUD takes an explicit `Session`. There are no migrations (`create_all` only adds
  tables), so ask before changing the DB schema.
- Frontend: Tailwind v4 (CSS-first config in `src/index.css`, custom classes via `@utility`).
  Keep Tailwind class names static strings (see `TINT` in `format.js`). Fire POST/PUT/DELETE
  only from event handlers, never from `useEffect` (StrictMode double-runs effects).
- **Don't name a frontend folder `lib/`**: the root `.gitignore` ignores `lib/`, which hides it from
  git *and* from Tailwind's source scanning.

## Known gotchas

- `MemorySaver` is in-memory. After a restart, `ensure_pending()` in `api/main.py` re-seeds a
  draft thread from the DB (the plan node keeps an existing plan, so it goes straight to the
  interrupt). Don't remove the early return in `make_plan`.
- In tests, patch `graph.nodes.call_llm` (nodes import the name directly) and point
  `database.db.engine` / `database.db.SessionLocal` at a temp DB (see `tests/test_api.py`).
- LLM provider: Groq (OpenAI-compatible API at `GROQ_BASE_URL`) when `GROQ_API_key` (or
  `GROQ_API_KEY`) is set, else OpenAI. Defaults: `openai/gpt-oss-20b` / `gpt-4o-mini` in
  `config/settings.py`; override with `GROQ_MODEL` / `OPENAI_MODEL` in `.env`. Groq's model list
  changes, so check `GET https://api.groq.com/openai/v1/models` before changing the default.
- `utils/llm.parse_json_response` strips code fences with `.replace("json", "")`, which also
  deletes "json" inside fenced content.
- `datetime.utcnow()` (deprecated) is still used in the DB layer.

## Rules for Claude

- Never read, print, edit or commit `.env`. Use `.env.example` for documentation.
- Don't modify or delete `data/*.db`. Tests must use a temporary database.
- Never call the real OpenAI API in tests.
- After changes run `python -m pytest`, `python -m ruff check .` and `npm run build` in
  `frontend/`, and report failures honestly.
- Ask before changing graph topology, the DB schema, or the resume payload shape shared by
  `graph/nodes.py` and `api/main.py`.

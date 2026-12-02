"""
Configuration and constants for the travel agent application.
"""

# LLM Settings
# Groq is used when GROQ_API_key is set in .env; otherwise OpenAI (OPENAI_API_KEY).
# Override the model with GROQ_MODEL / OPENAI_MODEL in .env.
GROQ_BASE_URL = "https://api.groq.com/openai/v1"
# Fast, low-cost everyday model; use "openai/gpt-oss-120b" for harder plans.
GROQ_MODEL = "openai/gpt-oss-20b"
LLM_MODEL = "gpt-4o-mini"  # OpenAI fallback
LLM_TEMPERATURE = 0.7

# Budget Settings
DEFAULT_BUDGET = 3000
MIN_BUDGET = 500
MAX_BUDGET = 50000

# Tool Settings
MAX_FLIGHT_OPTIONS = 3
MAX_HOTEL_OPTIONS = 3
MAX_CAR_OPTIONS = 3
MAX_ACTIVITY_OPTIONS = 4

# Date Format
DATE_FORMAT = "%Y-%m-%d"
DISPLAY_DATE_FORMAT = "%B %d, %Y"

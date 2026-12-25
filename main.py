import base64
import binascii
import hashlib
import hmac
import os
import secrets
import time
import sqlite3
import requests
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional, Dict, Any, List
from urllib.parse import urlsplit

from argon2 import PasswordHasher, exceptions as argon2_exceptions
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query, Request, Response, Security, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import APIKeyHeader
from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

# Load environment configuration
_ENV_PATH = Path(__file__).resolve().with_name(".env")
if _ENV_PATH.is_file():
    load_dotenv(dotenv_path=_ENV_PATH, override=True, interpolate=False)

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b").strip()
API_AUTH_SECRET = os.getenv("API_AUTH_SECRET", "").strip()
DATABASE_FILE = os.getenv("DATABASE_FILE", "nexus_storage.db").strip()
GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
SESSION_SECRET = os.getenv("SESSION_SECRET", "").strip()
SESSION_TTL_SECONDS = int(os.getenv("SESSION_TTL_SECONDS", "43200"))
REMEMBER_SESSION_TTL_SECONDS = int(os.getenv("REMEMBER_SESSION_TTL_SECONDS", "2592000"))
SESSION_COOKIE_SECURE = os.getenv("SESSION_COOKIE_SECURE", "true").strip().lower() in {"1", "true", "yes"}
SESSION_COOKIE_SAMESITE = os.getenv("SESSION_COOKIE_SAMESITE", "lax").strip().lower()
SESSION_COOKIE_NAME = "linguistai_session"
PASSWORD_HASHER = PasswordHasher()
DUMMY_PASSWORD_HASH = PASSWORD_HASHER.hash(secrets.token_urlsafe(32))
FRONTEND_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in os.getenv("FRONTEND_ORIGINS", "").split(",")
    if origin.strip()
]

if "*" in FRONTEND_ORIGINS:
    raise ValueError("FRONTEND_ORIGINS must list explicit origins; wildcard origins are not allowed.")
for frontend_origin in FRONTEND_ORIGINS:
    parsed_origin = urlsplit(frontend_origin)
    if (
        parsed_origin.scheme not in {"http", "https"}
        or not parsed_origin.netloc
        or parsed_origin.path not in {"", "/"}
        or parsed_origin.query
        or parsed_origin.fragment
    ):
        raise ValueError(f"Invalid frontend origin: {frontend_origin}")

if SESSION_COOKIE_SAMESITE not in {"lax", "strict", "none"}:
    raise ValueError("SESSION_COOKIE_SAMESITE must be 'lax', 'strict', or 'none'.")
if SESSION_TTL_SECONDS < 60:
    raise ValueError("SESSION_TTL_SECONDS must be at least 60.")
if REMEMBER_SESSION_TTL_SECONDS < SESSION_TTL_SECONDS:
    raise ValueError("REMEMBER_SESSION_TTL_SECONDS must be at least SESSION_TTL_SECONDS.")
if SESSION_COOKIE_SAMESITE == "none" and not SESSION_COOKIE_SECURE:
    raise ValueError("SESSION_COOKIE_SECURE must be true when SESSION_COOKIE_SAMESITE is 'none'.")

# Security header definition
api_key_header = APIKeyHeader(name="x-api-key", auto_error=False)


# --- Database Layer ---
def get_db():
    conn = sqlite3.connect(DATABASE_FILE, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def initialize_storage():
    with get_db() as conn:
        conn.execute("BEGIN IMMEDIATE")
        conn.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                username TEXT NOT NULL COLLATE NOCASE UNIQUE,
                email TEXT NOT NULL COLLATE NOCASE UNIQUE,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS api_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                endpoint TEXT NOT NULL,
                input_data TEXT,
                output_data TEXT,
                status TEXT NOT NULL DEFAULT 'SUCCESS',
                duration_ms REAL NOT NULL DEFAULT 0.0,
                user_id INTEGER REFERENCES users(id)
            )
        """)
        log_columns = {row["name"] for row in conn.execute("PRAGMA table_info(api_logs)")}
        if "status" not in log_columns:
            conn.execute("ALTER TABLE api_logs ADD COLUMN status TEXT NOT NULL DEFAULT 'LEGACY'")
        if "duration_ms" not in log_columns:
            conn.execute("ALTER TABLE api_logs ADD COLUMN duration_ms REAL NOT NULL DEFAULT 0.0")
        if "user_id" not in log_columns:
            conn.execute("ALTER TABLE api_logs ADD COLUMN user_id INTEGER REFERENCES users(id)")
        conn.execute("""
            CREATE TABLE IF NOT EXISTS frontend_sessions (
                session_id TEXT PRIMARY KEY,
                username TEXT NOT NULL,
                expires_at INTEGER NOT NULL,
                user_id INTEGER REFERENCES users(id)
            )
        """)
        session_columns = {row["name"] for row in conn.execute("PRAGMA table_info(frontend_sessions)")}
        if "user_id" not in session_columns:
            conn.execute("ALTER TABLE frontend_sessions ADD COLUMN user_id INTEGER REFERENCES users(id)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_api_logs_user_id_id ON api_logs(user_id, id DESC)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_frontend_sessions_user_id ON frontend_sessions(user_id)")
        conn.commit()


def save_log(
    endpoint: str,
    input_data: Any,
    output_data: Any,
    status: str = "SUCCESS",
    duration_ms: float = 0.0,
    user_id: Optional[int] = None,
):
    try:
        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO api_logs (timestamp, endpoint, input_data, output_data, status, duration_ms, user_id)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                    endpoint,
                    str(input_data)[:2000],  # Truncate very long inputs to protect storage
                    str(output_data)[:2000],
                    status,
                    round(duration_ms, 2),
                    user_id,
                )
            )
            conn.commit()
    except sqlite3.Error as e:
        print(f"[Database Error] Failed to write log: {e}")


# --- Lifespan Management ---
@asynccontextmanager
async def lifespan(app: FastAPI):
    initialize_storage()
    yield


app = FastAPI(
    title="Nexus AI Hub Pro",
    description="Enterprise-grade AI API for Intelligent Multilingual Translation, Contextual NLP, and System Observability.",
    version="4.1.0",
    lifespan=lifespan
)

# Browser origins must be explicit when cookies are enabled.
app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "x-api-key"],
)


# --- Authentication Dependency ---
def authenticate(api_key: str = Security(api_key_header)):
    if len(API_AUTH_SECRET) < 32:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="API authentication is not configured securely. Set API_AUTH_SECRET to a random secret of at least 32 characters."
        )
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing 'x-api-key' authentication header."
        )
    if not hmac.compare_digest(api_key.encode("utf-8"), API_AUTH_SECRET.encode("utf-8")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid 'x-api-key' secret provided."
        )
    return api_key


# --- Pydantic Request Models ---
class TextData(BaseModel):
    content: str = Field(..., min_length=1, description="Text content to be analyzed.")


class TranslationData(BaseModel):
    content: str = Field(..., min_length=1, description="Source text to translate.")
    target_lang: str = Field(default="English", description="Target language (e.g., Amharic, English, French).")


class RegistrationData(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=120)
    username: str = Field(..., min_length=3, max_length=30, pattern=r"^[A-Za-z0-9_.-]+$")
    email: EmailStr
    password: str = Field(..., min_length=12, max_length=128)

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str) -> str:
        normalized = " ".join(value.split())
        if not normalized:
            raise ValueError("Full name cannot be empty.")
        return normalized

    @field_validator("username", mode="before")
    @classmethod
    def normalize_username(cls, value: str) -> str:
        return value.strip() if isinstance(value, str) else value


class LoginData(BaseModel):
    identifier: str = Field(..., min_length=1, max_length=254)
    password: str = Field(..., min_length=1, max_length=128)
    remember_me: bool = False

    @model_validator(mode="before")
    @classmethod
    def accept_legacy_username_field(cls, values: Any) -> Any:
        if isinstance(values, dict) and "identifier" not in values and "username" in values:
            return {**values, "identifier": values["username"]}
        return values


def require_session_configuration():
    if len(SESSION_SECRET) < 32:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Frontend session authentication is not configured securely. Set SESSION_SECRET to a random secret of at least 32 characters."
        )


def require_frontend_origin(request: Request):
    origin = request.headers.get("origin")
    if origin not in FRONTEND_ORIGINS:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Request origin is not allowed."
        )
    return origin


def public_user(user: sqlite3.Row) -> dict:
    return {
        "id": user["id"],
        "full_name": user["full_name"],
        "username": user["username"],
        "email": user["email"],
        "created_at": user["created_at"],
    }


def create_session_token(user: sqlite3.Row, remember_me: bool) -> tuple[str, int]:
    ttl_seconds = REMEMBER_SESSION_TTL_SECONDS if remember_me else SESSION_TTL_SECONDS
    expires_at = int(time.time()) + ttl_seconds
    session_id = secrets.token_urlsafe(32)
    with get_db() as conn:
        conn.execute("DELETE FROM frontend_sessions WHERE expires_at <= ?", (int(time.time()),))
        conn.execute(
            "INSERT INTO frontend_sessions (session_id, username, expires_at, user_id) VALUES (?, ?, ?, ?)",
            (session_id, user["username"], expires_at, user["id"])
        )
        conn.commit()

    payload = base64.urlsafe_b64encode(
        f"{expires_at}:{session_id}:{user['id']}".encode("utf-8")
    ).decode("ascii").rstrip("=")
    signature = hmac.new(
        SESSION_SECRET.encode("utf-8"),
        payload.encode("ascii"),
        hashlib.sha256
    ).hexdigest()
    return f"{payload}.{signature}", ttl_seconds


def get_session(request: Request) -> tuple[dict, str]:
    require_session_configuration()
    token = request.cookies.get(SESSION_COOKIE_NAME, "")
    payload, separator, supplied_signature = token.partition(".")
    if not separator or not payload or not supplied_signature:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sign in is required.")

    expected_signature = hmac.new(
        SESSION_SECRET.encode("utf-8"),
        payload.encode("ascii", errors="ignore"),
        hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(supplied_signature, expected_signature):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session is invalid or expired.")

    try:
        decoded_payload = base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)).decode("utf-8")
        expires_text, separator, remainder = decoded_payload.partition(":")
        session_id, session_separator, user_id_text = remainder.partition(":")
        expires_at = int(expires_text)
        user_id = int(user_id_text)
    except (ValueError, UnicodeDecodeError, binascii.Error):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session is invalid or expired.")

    if not separator or not session_separator or expires_at <= int(time.time()):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session is invalid or expired.")

    with get_db() as conn:
        stored_session = conn.execute(
            """
            SELECT u.id, u.full_name, u.username, u.email, u.created_at, s.expires_at
            FROM frontend_sessions AS s
            JOIN users AS u ON u.id = s.user_id
            WHERE s.session_id = ? AND s.user_id = ?
            """,
            (session_id, user_id)
        ).fetchone()
    if not stored_session or stored_session["expires_at"] != expires_at:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session is invalid or expired.")
    return public_user(stored_session), session_id


def get_session_user(request: Request) -> dict:
    return get_session(request)[0]


def register_user(credentials: RegistrationData) -> dict:
    username = credentials.username
    email = str(credentials.email).strip().lower()
    full_name = credentials.full_name
    password_hash = PASSWORD_HASHER.hash(credentials.password)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")

    try:
        with get_db() as conn:
            conn.execute("BEGIN IMMEDIATE")
            if conn.execute(
                "SELECT 1 FROM users WHERE username = ? COLLATE NOCASE",
                (username,)
            ).fetchone():
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That username is already registered.")
            if conn.execute(
                "SELECT 1 FROM users WHERE email = ? COLLATE NOCASE",
                (email,)
            ).fetchone():
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That email address is already registered.")
            cursor = conn.execute(
                """
                INSERT INTO users (full_name, username, email, password_hash, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (full_name, username, email, password_hash, now, now)
            )
            user = conn.execute(
                "SELECT id, full_name, username, email, created_at FROM users WHERE id = ?",
                (cursor.lastrowid,)
            ).fetchone()
            return public_user(user)
    except sqlite3.IntegrityError as exc:
        message = str(exc).lower()
        if "users.username" in message:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That username is already registered.") from exc
        if "users.email" in message:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That email address is already registered.") from exc
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="The account conflicts with existing registration data.") from exc


# --- Helper Function for Groq API Calls ---
def call_groq_llm(system_prompt: str, user_prompt: str, temperature: float = 0.2) -> str:
    if not GROQ_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="GROQ_API_KEY is not configured on the server. Please set it in .env or cloud environment variables."
        )

    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json"
    }

    # Primary model with automatic fallback to supported Groq model
    models_to_try = [GROQ_MODEL, "openai/gpt-oss-20b"]
    models_to_try = list(dict.fromkeys(models_to_try))

    last_error_message = "Unknown error"

    for model_name in models_to_try:
        payload = {
            "model": model_name,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            "temperature": temperature,
            "max_tokens": 2048
        }
        if model_name.startswith("openai/gpt-oss-"):
            payload["reasoning_effort"] = "low"

        try:
            response = requests.post(GROQ_API_URL, headers=headers, json=payload, timeout=20)
            
            if response.status_code == 200:
                data = response.json()
                content = (data["choices"][0]["message"].get("content") or "").strip()
                if content:
                    return content
                last_error_message = f"Model '{model_name}' returned an empty response."
                continue

            # Parse Groq response error
            try:
                error_json = response.json()
                err_detail = error_json.get("error", {}).get("message", response.text)
                err_code = error_json.get("error", {}).get("code", "")
            except Exception:
                err_detail = response.text
                err_code = ""

            # Check for invalid API key
            if response.status_code == 401 or err_code == "invalid_api_key":
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail="Invalid or expired Groq API Key. Please update GROQ_API_KEY in your .env or Render dashboard."
                )

            # Check for rate limiting
            if response.status_code == 429:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Groq API rate limit reached. Please wait a few seconds and try again."
                )

            last_error_message = f"Model '{model_name}' failed: {err_detail}"
            continue

        except requests.exceptions.Timeout:
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail="Groq AI engine timed out after 20 seconds. Please try again."
            )
        except requests.exceptions.RequestException as e:
            last_error_message = str(e)
            continue

    raise HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail=f"Groq AI Engine failed. Detail: {last_error_message}"
    )


# --- Endpoints ---

@app.get("/health", tags=["System"])
def health_check():
    """System health monitor and diagnostic check."""
    return {
        "status": "Healthy",
        "timestamp": datetime.now().isoformat(),
        "database": "Connected",
        "groq_configured": bool(GROQ_API_KEY and len(GROQ_API_KEY) > 10),
        "active_model": GROQ_MODEL,
        "engine": "AI-System-Ready"
    }


@app.post("/api/auth/register", status_code=status.HTTP_201_CREATED, tags=["Frontend"])
def frontend_register(
    credentials: RegistrationData,
    origin: str = Depends(require_frontend_origin)
):
    require_session_configuration()
    return register_user(credentials)


@app.post("/api/auth/login", tags=["Frontend"])
def frontend_login(
    credentials: LoginData,
    response: Response,
    origin: str = Depends(require_frontend_origin)
):
    require_session_configuration()
    identifier = credentials.identifier.strip()
    with get_db() as conn:
        user = conn.execute(
            """
            SELECT id, full_name, username, email, password_hash, created_at
            FROM users
            WHERE username = ? COLLATE NOCASE OR email = ? COLLATE NOCASE
            """,
            (identifier, identifier.lower())
        ).fetchone()

    password_hash = user["password_hash"] if user else DUMMY_PASSWORD_HASH
    try:
        password_valid = PASSWORD_HASHER.verify(password_hash, credentials.password)
    except argon2_exceptions.VerificationError:
        password_valid = False
    if not user or not password_valid:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password.")

    if PASSWORD_HASHER.check_needs_rehash(user["password_hash"]):
        updated_hash = PASSWORD_HASHER.hash(credentials.password)
        with get_db() as conn:
            conn.execute("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?", (
                updated_hash,
                datetime.now(timezone.utc).isoformat(timespec="seconds"),
                user["id"],
            ))

    session_token, ttl_seconds = create_session_token(user, credentials.remember_me)
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=session_token,
        max_age=ttl_seconds if credentials.remember_me else None,
        httponly=True,
        secure=SESSION_COOKIE_SECURE,
        samesite=SESSION_COOKIE_SAMESITE,
        path="/api"
    )
    return public_user(user)


@app.post("/api/auth/logout", tags=["Frontend"])
def frontend_logout(
    request: Request,
    response: Response,
    origin: str = Depends(require_frontend_origin)
):
    _, session_id = get_session(request)
    with get_db() as conn:
        conn.execute("DELETE FROM frontend_sessions WHERE session_id = ?", (session_id,))
        conn.commit()
    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        httponly=True,
        secure=SESSION_COOKIE_SECURE,
        samesite=SESSION_COOKIE_SAMESITE,
        path="/api"
    )
    return {"status": "signed_out"}


@app.get("/api/auth/me", tags=["Frontend"])
def frontend_session(user: dict = Depends(get_session_user)):
    return user


@app.get("/api/health", tags=["Frontend"])
def frontend_health():
    return health_check()


@app.post("/api/v1/process/translate", tags=["Frontend"])
def frontend_translate(
    request: TranslationData,
    user: dict = Depends(get_session_user),
    origin: str = Depends(require_frontend_origin)
):
    return _process_translate(request, user["id"])


@app.post("/api/v1/process/analyze", tags=["Frontend"])
def frontend_analyze(
    request: TextData,
    user: dict = Depends(get_session_user),
    origin: str = Depends(require_frontend_origin)
):
    return _process_analyze(request, user["id"])


@app.get("/api/v1/system/stats", tags=["Frontend"])
def frontend_stats(user: dict = Depends(get_session_user)):
    return _get_stats(user["id"])


@app.get("/api/v1/system/logs", tags=["Frontend"])
def frontend_logs(
    limit: int = Query(default=15, ge=1, le=100),
    user: dict = Depends(get_session_user)
):
    return _view_logs(limit, user["id"])


def _process_translate(request: TranslationData, user_id: Optional[int] = None):
    """
    Translates input text into the specified target language using high-accuracy AI models.
    Supports Amharic, English, French, Spanish, Arabic, and all major languages.
    """
    start_time = time.time()
    system_prompt = (
        f"You are a professional enterprise translator. Translate the user input accurately into {request.target_lang}. "
        "Maintain the exact original tone, nuances, and formatting. Return ONLY the translation, without conversational preamble or meta explanations."
    )

    try:
        translated_text = call_groq_llm(system_prompt, request.content, temperature=0.1)
        duration = (time.time() - start_time) * 1000
        save_log("/translate", {"text": request.content, "lang": request.target_lang}, translated_text, "SUCCESS", duration, user_id)
        return {
            "result": translated_text,
            "target_lang": request.target_lang,
            "duration_ms": round(duration, 2)
        }
    except HTTPException as e:
        duration = (time.time() - start_time) * 1000
        save_log("/translate", {"text": request.content, "lang": request.target_lang}, str(e.detail), "FAILED", duration, user_id)
        raise e
    except Exception as e:
        duration = (time.time() - start_time) * 1000
        save_log("/translate", {"text": request.content, "lang": request.target_lang}, str(e), "ERROR", duration, user_id)
        raise HTTPException(status_code=500, detail=f"Internal Server Error: {str(e)}")


@app.post("/v1/process/translate", dependencies=[Depends(authenticate)], tags=["Linguistics"])
def translate(request: TranslationData):
    return _process_translate(request)


def _process_analyze(request: TextData, user_id: Optional[int] = None):
    """
    Analyzes sentiment, key themes, and provides a structured synthesis of the content.
    """
    start_time = time.time()
    system_prompt = (
        "You are an expert NLP analyst. Analyze the provided text and output a clear, structured insight in this format:\n"
        "Summary: <1 concise sentence summary>\n"
        "Sentiment: <Positive | Neutral | Negative with confidence level>\n"
        "Key Topics: <Comma-separated main concepts or keywords>\n"
        "Tone: <Formal, Casual, Urgent, Informative, etc.>"
    )

    try:
        analysis_result = call_groq_llm(system_prompt, request.content, temperature=0.3)
        duration = (time.time() - start_time) * 1000
        save_log("/analyze", request.content, analysis_result, "SUCCESS", duration, user_id)
        return {
            "analysis": analysis_result,
            "duration_ms": round(duration, 2)
        }
    except HTTPException as e:
        duration = (time.time() - start_time) * 1000
        save_log("/analyze", request.content, str(e.detail), "FAILED", duration, user_id)
        raise e
    except Exception as e:
        duration = (time.time() - start_time) * 1000
        save_log("/analyze", request.content, str(e), "ERROR", duration, user_id)
        raise HTTPException(status_code=500, detail=f"Internal Server Error: {str(e)}")


@app.post("/v1/process/analyze", dependencies=[Depends(authenticate)], tags=["Linguistics"])
def analyze(request: TextData):
    return _process_analyze(request)


def _get_stats(user_id: Optional[int]):
    """Provides system usage analytics, endpoint distributions, and latency metrics."""
    user_filter = " WHERE user_id = ?" if user_id is not None else ""
    params = (user_id,) if user_id is not None else ()
    success_filter = " WHERE status='SUCCESS'" + (" AND user_id = ?" if user_id is not None else "")
    try:
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT endpoint, COUNT(*) FROM api_logs" + user_filter + " GROUP BY endpoint", params)
            endpoint_counts = dict(cursor.fetchall())

            cursor.execute("SELECT status, COUNT(*) FROM api_logs" + user_filter + " GROUP BY status", params)
            status_counts = dict(cursor.fetchall())

            cursor.execute("SELECT COUNT(*) FROM api_logs" + user_filter, params)
            total = cursor.fetchone()[0]

            cursor.execute("SELECT AVG(duration_ms) FROM api_logs" + success_filter, params)
            avg_duration_row = cursor.fetchone()
            avg_duration = round(avg_duration_row[0], 2) if avg_duration_row and avg_duration_row[0] else 0.0

        return {
            "total_requests": total,
            "endpoint_distribution": endpoint_counts,
            "status_distribution": status_counts,
            "avg_latency_ms": avg_duration
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database query failed: {str(e)}")


@app.get("/v1/system/stats", dependencies=[Depends(authenticate)], tags=["System"])
def get_stats():
    return _get_stats(None)


def _view_logs(limit: int, user_id: Optional[int]):
    """Retrieves recent API call history."""
    user_filter = " WHERE user_id = ?" if user_id is not None else ""
    params = (user_id, limit) if user_id is not None else (limit,)
    try:
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT id, timestamp, endpoint, status, duration_ms, input_data, output_data FROM api_logs"
                + user_filter + " ORDER BY id DESC LIMIT ?",
                params
            )
            rows = cursor.fetchall()

        logs = [dict(row) for row in rows]
        return {"history": logs, "count": len(logs)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database query failed: {str(e)}")


@app.get("/v1/system/logs", dependencies=[Depends(authenticate)], tags=["System"])
def view_logs(limit: int = 25):
    return _view_logs(limit, None)
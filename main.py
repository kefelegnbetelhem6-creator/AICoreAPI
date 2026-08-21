from fastapi import FastAPI, HTTPException, Depends, Security
from fastapi.security import APIKeyHeader
from pydantic import BaseModel
import requests
import os
import sqlite3
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
API_AUTH_SECRET = os.getenv("API_AUTH_SECRET", "dev-access-key-2026")

api_key_header = APIKeyHeader(name="x-api-key", auto_error=False)

app = FastAPI(
    title="Nexus AI Hub Pro",
    description="Enterprise-grade API for AI-powered linguistics and system monitoring.",
    version="4.0.0"
)

def initialize_storage():
    connection = sqlite3.connect('nexus_storage.db')
    cursor = connection.cursor()
    cursor.execute('''CREATE TABLE IF NOT EXISTS api_logs
                     (id INTEGER PRIMARY KEY AUTOINCREMENT, 
                      timestamp TEXT, endpoint TEXT, 
                      input_data TEXT, output_data TEXT)''')
    connection.commit()
    connection.close()

def save_log(endpoint, input_data, output_data):
    try:
        connection = sqlite3.connect('nexus_storage.db')
        cursor = connection.cursor()
        cursor.execute("INSERT INTO api_logs (timestamp, endpoint, input_data, output_data) VALUES (?,?,?,?)",
                      (datetime.now().strftime("%Y-%m-%d %H:%M:%S"), endpoint, str(input_data), str(output_data)))
        connection.commit()
        connection.close()
    except Exception as e:
        print(f"Database Log Error: {e}")

class TextData(BaseModel):
    content: str

class TranslationData(BaseModel):
    content: str
    target_lang: str = "English"

def authenticate(api_key: str = Security(api_key_header)):
    if not api_key or api_key != API_AUTH_SECRET:
        raise HTTPException(status_code=401, detail="Invalid or Missing Access Key")
    return api_key

@app.on_event("startup")
def on_startup():
    initialize_storage()

@app.get("/health")
def health_check():
    return {
        "status": "Healthy",
        "timestamp": datetime.now().isoformat(),
        "database": "Connected",
        "engine": "AI-System-Ready"
    }

@app.post("/v1/process/analyze", dependencies=[Depends(authenticate)])
def analyze(request: TextData):
    if not GROQ_API_KEY:
        raise HTTPException(status_code=500, detail="GROQ_API_KEY is not configured in .env")

    url = "https://api.groq.com/openai/v1/chat/completions"
    headers = {"Authorization": f"Bearer {GROQ_API_KEY}", "Content-Type": "application/json"}
    payload = {
        "model": "openai/gpt-oss-20b",
        "messages": [
            {"role": "system", "content": "Analyze sentiment and provide a 1-sentence summary. Format: [Summary] | [Sentiment]"},
            {"role": "user", "content": request.content}
        ]
    }
    try:
        res = requests.post(url, headers=headers, json=payload, timeout=15)
        res.raise_for_status()
        result = res.json()['choices'][0]['message']['content']
        save_log("/analyze", request.content, result)
        return {"analysis": result}
    except requests.exceptions.RequestException as e:
        error_msg = res.json() if 'res' in locals() else str(e)
        raise HTTPException(status_code=502, detail=f"Groq API Error: {error_msg}")

@app.post("/v1/process/translate", dependencies=[Depends(authenticate)])
def translate(request: TranslationData):
    if not GROQ_API_KEY:
        raise HTTPException(status_code=500, detail="GROQ_API_KEY is not configured in .env")

    url = "https://api.groq.com/openai/v1/chat/completions"
    headers = {"Authorization": f"Bearer {GROQ_API_KEY}", "Content-Type": "application/json"}
    payload = {
        "model": "openai/gpt-oss-20b",
        "messages": [
            {"role": "system", "content": f"Translate to {request.target_lang}. Return ONLY the translated text."},
            {"role": "user", "content": request.content}
        ]
    }
    try:
        res = requests.post(url, headers=headers, json=payload, timeout=15)
        res.raise_for_status()
        result = res.json()['choices'][0]['message']['content']
        save_log("/translate", request.content, result)
        return {"result": result}
    except requests.exceptions.RequestException as e:
        error_msg = res.json() if 'res' in locals() else str(e)
        raise HTTPException(status_code=502, detail=f"Translation Service Error: {error_msg}")

@app.get("/v1/system/stats", dependencies=[Depends(authenticate)])
def get_stats():
    connection = sqlite3.connect('nexus_storage.db')
    cursor = connection.cursor()
    cursor.execute("SELECT endpoint, COUNT(*) FROM api_logs GROUP BY endpoint")
    usage = cursor.fetchall()
    cursor.execute("SELECT COUNT(*) FROM api_logs")
    total = cursor.fetchone()[0]
    connection.close()
    return {"total_requests": total, "endpoint_distribution": dict(usage)}

@app.get("/v1/system/logs", dependencies=[Depends(authenticate)])
def view_logs():
    connection = sqlite3.connect('nexus_storage.db')
    cursor = connection.cursor()
    cursor.execute("SELECT * FROM api_logs ORDER BY id DESC LIMIT 20")
    data = cursor.fetchall()
    connection.close()
    return {"history": data}
#fff
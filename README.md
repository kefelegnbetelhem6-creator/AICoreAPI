# 🚀 Nexus AI Hub Pro - Advanced AI Backend

A professional, high-performance REST API built with **FastAPI** and **Llama 3.3 (Groq)**. This system provides linguistic intelligence services with robust security, database logging, and system monitoring.
## 📸 API Interface Preview
![Swagger UI](screenshots/demo.png)
## ✨ Key Features
- **Linguistic Intelligence:** Direct sentiment analysis and topic extraction.
- **Bi-directional Translation:** Seamless translation between English, Amharic, and other languages.
- **Activity Logging:** All API requests and AI responses are archived in an SQLite database.
- **Usage Analytics:** Real-time statistics and health monitoring via `/v1/system/stats` and `/health`.
- **Security:** Header-based API Key authentication for protected access.

## 🛠️ Tech Stack
- **Framework:** FastAPI
- **AI Engine:** Groq Cloud API (Llama-3.3-70b-versatile)
- **Database:** SQLite
- **Environment:** Python 3.13

## ⚙️ Quick Start
1. `pip install -r requirements.txt`
2. Configure `.env` with `GROQ_API_KEY` and `API_AUTH_SECRET`.
3. Start Server: `uvicorn main:app --reload`

---
### 👤 Author
- Betelhem Kefelegn
- 4th Year Software Engineering Student
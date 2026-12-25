import hmac
import os
import time
import requests
import streamlit as st
from streamlit_mic_recorder import speech_to_text

# Page Configuration
st.set_page_config(
    page_title="LinguistAI Hub Pro",
    page_icon="🎙️",
    layout="wide",
    initial_sidebar_state="expanded"
)

# Custom Styling for Enterprise Design
st.markdown("""
<style>
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');
    
    html, body, [class*="css"] {
        font-family: 'Plus Jakarta Sans', sans-serif;
    }
    
    .metric-card {
        background: linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 100%);
        border: 1px solid rgba(128, 128, 128, 0.2);
        border-radius: 12px;
        padding: 18px;
        text-align: center;
        transition: transform 0.2s ease;
    }
    .metric-card:hover {
        transform: translateY(-2px);
    }
    
    .result-container {
        border-radius: 12px;
        border-left: 5px solid #10b981;
        background: rgba(16, 185, 129, 0.08);
        padding: 20px;
        margin-top: 15px;
        line-height: 1.6;
    }

    .error-container {
        border-radius: 12px;
        border-left: 5px solid #ef4444;
        background: rgba(239, 68, 68, 0.08);
        padding: 16px;
        margin-top: 15px;
    }

    .voice-box {
        border: 2px dashed rgba(59, 130, 246, 0.5);
        border-radius: 14px;
        padding: 18px;
        text-align: center;
        background: rgba(59, 130, 246, 0.04);
        margin-bottom: 20px;
    }

    .badge {
        display: inline-block;
        padding: 4px 10px;
        font-size: 0.8rem;
        font-weight: 600;
        border-radius: 20px;
        background-color: rgba(59, 130, 246, 0.15);
        color: #3b82f6;
    }

    div.stButton > button {
        border-radius: 8px;
        font-weight: 600;
        transition: all 0.2s ease;
    }
</style>
""", unsafe_allow_html=True)

# Authentication configuration
APP_USERNAME = os.getenv("APP_USERNAME", "").strip()
APP_PASSWORD = os.getenv("APP_PASSWORD", "")
API_AUTH_SECRET = os.getenv("API_AUTH_SECRET", "").strip()

if 'authenticated' not in st.session_state:
    st.session_state.authenticated = False
if 'current_user' not in st.session_state:
    st.session_state.current_user = ""
if 'api_base_url' not in st.session_state:
    st.session_state.api_base_url = os.getenv("API_BASE_URL", "https://aicoreapi.onrender.com")
# Login View
if not st.session_state.authenticated:
    _, col, _ = st.columns([1, 2, 1])
    with col:
        st.markdown("<h1 style='text-align: center;'>🔐 LinguistAI Hub</h1>", unsafe_allow_html=True)
        st.markdown("<p style='text-align: center; color: gray;'>Enterprise Language & NLP Intelligence Platform</p>", unsafe_allow_html=True)
        
        with st.form("login_form"):
            username = st.text_input("Username", placeholder="Workspace username")
            password = st.text_input("Password", type="password")
            submit = st.form_submit_button("Sign In to Workspace", use_container_width=True)
            
            if submit:
                if not APP_USERNAME or len(APP_PASSWORD) < 12:
                    st.error("Sign-in is unavailable. Configure APP_USERNAME and an APP_PASSWORD of at least 12 characters on the server.")
                elif (
                    hmac.compare_digest(username.encode("utf-8"), APP_USERNAME.encode("utf-8"))
                    and hmac.compare_digest(password.encode("utf-8"), APP_PASSWORD.encode("utf-8"))
                ):
                    st.session_state.authenticated = True
                    st.session_state.current_user = username
                    st.success("Authenticated successfully!")
                    st.rerun()
                else:
                    st.error("Invalid username or password. Check credentials.")
    st.stop()


# Sidebar Configuration
with st.sidebar:
    st.title("🎙️ LinguistAI Hub")
    st.caption(f"Logged in as **{st.session_state.current_user.capitalize()}**")
    
    st.divider()
    st.subheader("⚙️ Server Configuration")
    
    server_mode = st.radio(
        "Backend Target:",
        ["Cloud (Render)", "Local (localhost:8000)", "Custom URL"],
        index=0 if "onrender.com" in st.session_state.api_base_url else 1
    )
    
    if server_mode == "Cloud (Render)":
        st.session_state.api_base_url = "https://aicoreapi.onrender.com"
    elif server_mode == "Local (localhost:8000)":
        st.session_state.api_base_url = "http://127.0.0.1:8000"
    else:
        st.session_state.api_base_url = st.text_input("API URL", value=st.session_state.api_base_url)

    if len(API_AUTH_SECRET) < 32:
        st.warning("API authentication is not configured securely. Set API_AUTH_SECRET to a random secret of at least 32 characters.")
    
    # Ping Server Health
    if st.button("🔍 Check Backend Health", use_container_width=True):
        try:
            start_ping = time.time()
            resp = requests.get(f"{st.session_state.api_base_url}/health", timeout=12)
            ping_ms = round((time.time() - start_ping) * 1000)
            if resp.status_code == 200:
                health_data = resp.json()
                groq_status = "✅ Groq Configured" if health_data.get("groq_configured") else "⚠️ Groq Key Missing"
                st.success(f"🟢 Online ({ping_ms}ms)\n{groq_status}")
            else:
                st.warning(f"🟡 Server responded with code {resp.status_code}")
        except requests.exceptions.Timeout:
            st.error("⏳ Timeout: Render free instance is likely waking up from sleep (takes ~45s). Try again shortly.")
        except Exception as e:
            st.error(f"🔴 Offline: Unable to reach backend. Ensure it is running.")

    st.divider()
    if st.button("🚪 Logout Session", use_container_width=True):
        st.session_state.authenticated = False
        st.rerun()


# Main Application Interface
st.title("🎙️ LinguistAI Hub Pro")
st.markdown("Advanced Multi-Language Translation, Speech Transcription, and Contextual Analysis.")

tab_trans, tab_nlp, tab_metrics, tab_guide = st.tabs([
    "🌐 Smart Translation", 
    "🧠 Contextual Analysis", 
    "📊 Observability & Stats",
    "💡 Troubleshooting & Guide"
])


# =========================================================
# TAB 1: Smart Translation
# =========================================================
with tab_trans:
    col_left, col_right = st.columns([1, 1], gap="large")

    with col_left:
        st.subheader("Source Input")
        
        # Audio Dictation Box
        st.markdown('<div class="voice-box">', unsafe_allow_html=True)
        st.write("🎙️ **Voice Dictation**")
        st.caption("Press Start, speak, and click Stop to convert voice to text.")
        v_text = speech_to_text(
            language='en',
            start_prompt="🔴 Start Recording",
            stop_prompt="⏹️ Stop & Insert Text",
            key='speech_trans'
        )
        st.markdown('</div>', unsafe_allow_html=True)

        # Prepopulate with audio text if recorded
        default_val = v_text if v_text else ""
        content = st.text_area(
            "Enter text or use speech dictation above:",
            value=default_val,
            placeholder="Type or dictate text to translate...",
            height=160
        )

        c_lang, c_btn = st.columns([2, 1])
        with c_lang:
            target_lang = st.selectbox(
                "Target Language:",
                ["Amharic", "English", "French", "Spanish", "Arabic", "German", "Chinese", "Tigrinya", "Oromo", "Swahili", "Italian"]
            )
        with c_btn:
            st.write("##")
            translate_btn = st.button("Translate 🚀", use_container_width=True, type="primary")

    with col_right:
        st.subheader("AI Output")
        
        if translate_btn:
            if not content.strip():
                st.warning("⚠️ Please provide text to translate.")
            else:
                with st.spinner(f"Translating to {target_lang} via Groq AI..."):
                    try:
                        headers = {
                            "x-api-key": API_AUTH_SECRET,
                            "Content-Type": "application/json"
                        }
                        payload = {"content": content, "target_lang": target_lang}
                        res = requests.post(
                            f"{st.session_state.api_base_url}/v1/process/translate",
                            json=payload,
                            headers=headers,
                            timeout=25
                        )

                        if res.status_code == 200:
                            data = res.json()
                            result_text = data.get("result", "")
                            duration = data.get("duration_ms", 0)
                            
                            st.markdown(
                                f"""
                                <div class="result-container">
                                    <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
                                        <strong>{target_lang} Translation</strong>
                                        <span class="badge">{duration} ms</span>
                                    </div>
                                    <div style="font-size:1.15rem; white-space:pre-wrap;">{result_text}</div>
                                </div>
                                """,
                                unsafe_allow_html=True
                            )
                            
                            # Handy copy code box
                            st.code(result_text, language="text")
                        else:
                            try:
                                err_info = res.json().get("detail", res.text)
                            except Exception:
                                err_info = res.text
                            
                            st.markdown(
                                f"""
                                <div class="error-container">
                                    <strong>❌ Translation Failed (HTTP {res.status_code}):</strong><br>
                                    <code>{err_info}</code>
                                </div>
                                """,
                                unsafe_allow_html=True
                            )
                            if "Invalid or expired Groq API Key" in str(err_info) or "invalid_api_key" in str(err_info):
                                st.info("👉 **Fix Needed**: Your Groq API key is expired or invalid. Get a free key at [console.groq.com/keys](https://console.groq.com/keys) and update `.env` or Render settings.")

                    except requests.exceptions.Timeout:
                        st.error("⏳ Request timed out. The server took too long to respond.")
                    except requests.exceptions.ConnectionError:
                        st.error(f"🔴 Connection failed: Could not connect to {st.session_state.api_base_url}. Verify backend is running.")
                    except Exception as ex:
                        st.error(f"⚠️ Unexpected error: {str(ex)}")
        else:
            st.info("Translation result will appear here after clicking **Translate**.")


# =========================================================
# TAB 2: Contextual Analysis
# =========================================================
with tab_nlp:
    st.subheader("Contextual NLP & Sentiment Engine")
    st.caption("Deep sentiment, executive summary, tone analysis, and key themes extraction.")

    analysis_input = st.text_area(
        "Enter paragraph, review, or article for analysis:",
        placeholder="Paste text here...",
        height=180
    )

    if st.button("Generate Insights 🧠", type="primary"):
        if not analysis_input.strip():
            st.warning("Please enter text to analyze.")
        else:
            with st.spinner("Analyzing text with Groq AI..."):
                try:
                    headers = {"x-api-key": API_AUTH_SECRET}
                    res = requests.post(
                        f"{st.session_state.api_base_url}/v1/process/analyze",
                        json={"content": analysis_input},
                        headers=headers,
                        timeout=25
                    )

                    if res.status_code == 200:
                        analysis_output = res.json().get("analysis", "")
                        duration = res.json().get("duration_ms", 0)

                        st.success(f"Analysis completed in {duration} ms")
                        st.markdown(
                            f"""
                            <div class="result-container" style="border-left-color: #6366f1; background: rgba(99, 102, 241, 0.08);">
                                <div style="font-size:1.05rem; white-space:pre-wrap;">{analysis_output}</div>
                            </div>
                            """,
                            unsafe_allow_html=True
                        )
                    else:
                        try:
                            err = res.json().get("detail", res.text)
                        except Exception:
                            err = res.text
                        st.error(f"Analysis Failed ({res.status_code}): {err}")
                except Exception as ex:
                    st.error(f"Request error: {str(ex)}")


# =========================================================
# TAB 3: Observability & Stats
# =========================================================
with tab_metrics:
    st.subheader("System Telemetry & Request Monitoring")
    
    col_btn, _ = st.columns([1, 4])
    with col_btn:
        refresh = st.button("🔄 Refresh Telemetry", use_container_width=True)

    try:
        headers = {"x-api-key": API_AUTH_SECRET}
        stats_res = requests.get(f"{st.session_state.api_base_url}/v1/system/stats", headers=headers, timeout=10)
        logs_res = requests.get(f"{st.session_state.api_base_url}/v1/system/logs?limit=15", headers=headers, timeout=10)

        if stats_res.status_code == 200:
            stats = stats_res.json()
            total_req = stats.get("total_requests", 0)
            status_dist = stats.get("status_distribution", {})
            successes = status_dist.get("SUCCESS", 0)
            success_rate = round((successes / total_req * 100), 1) if total_req > 0 else 100.0
            avg_latency = stats.get("avg_latency_ms", 0.0)

            # Metric cards
            m1, m2, m3 = st.columns(3)
            with m1:
                st.metric("Total Requests Processed", total_req)
            with m2:
                st.metric("Success Rate", f"{success_rate}%")
            with m3:
                st.metric("Avg Latency (ms)", f"{avg_latency} ms")

            st.write("### Endpoint Distribution")
            endpoint_dist = stats.get("endpoint_distribution", {})
            if endpoint_dist:
                st.bar_chart(endpoint_dist)
            else:
                st.caption("No endpoint activity recorded yet.")

        if logs_res.status_code == 200:
            st.write("### Recent Transaction Logs")
            history = logs_res.json().get("history", [])
            if history:
                st.dataframe(history, use_container_width=True)
            else:
                st.caption("No log records found.")

    except Exception as ex:
        st.warning(f"Telemetry unavailable: Ensure the backend is reachable. ({str(ex)})")


# =========================================================
# TAB 4: Troubleshooting & Guide
# =========================================================
with tab_guide:
    st.subheader("💡 Diagnostic & Architecture Guide")
    st.markdown("""
    ### Why did the 502 / 'Invalid API Key' error happen?
    1. **Expired or Revoked Groq Key:**
       - The Groq API key configured on Render and in `.env` was either expired or revoked.
       - Groq rejected requests with `401 Unauthorized: Invalid API Key`.
    2. **Invalid Model Name:**
       - Ensure `GROQ_MODEL` is set to a model enabled on your Groq account (default: `openai/gpt-oss-20b`).
       - Removed/inaccessible model names (such as `llama-3.1-8b-instant` or `llama-3.3-70b-versatile` on accounts without access) will cause Groq to reject requests.
    3. **Error Masking in Frontend:**
       - Previously, `ui.py` caught every HTTP error with a generic `AI Engine Busy` alert, hiding the real root cause from you.
    
    ---
    ### How to get a free Groq API key:
    1. Visit [console.groq.com/keys](https://console.groq.com/keys).
    2. Create a free account and click **Create API Key**.
    3. Copy your key (starts with `gsk_...`).
    4. Paste it into your local `.env` file and into your Render Dashboard under **Environment Variables**.
    
    ---
    ### How to run locally:
    ```bash
    # 1. Start the FastAPI backend:
    uvicorn main:app --reload --port 8000

    # 2. In another terminal, start the Streamlit UI:
    streamlit run ui.py
    ```
    """)
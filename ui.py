import streamlit as st
import requests
from streamlit_mic_recorder import speech_to_text

st.set_page_config(
    page_title="LinguistAI Hub",
    page_icon="🎙️",
    layout="centered"
)

st.markdown("""
    <style>
    .main {
        background-color: transparent;
    }
    .stApp {
        max-width: 800px;
        margin: 0 auto;
    }
    .login-card {
        padding: 30px;
        border-radius: 12px;
        border: 1px solid #ddd;
        background-color: #ffffff;
        box-shadow: 0 4px 12px rgba(0,0,0,0.05);
        color: #333;
    }
    div.stButton > button {
        width: 100%;
        border-radius: 8px;
        font-weight: 600;
        height: 3em;
    }
    .voice-box {
        border: 2px solid #007bff;
        padding: 20px;
        border-radius: 15px;
        text-align: center;
        margin-bottom: 25px;
        background-color: rgba(0, 123, 255, 0.05);
    }
    .result-area {
        background-color: #d4edda;
        color: #155724;
        padding: 20px;
        border-radius: 10px;
        border: 1px solid #c3e6cb;
        margin-top: 20px;
    }
    </style>
    """, unsafe_allow_html=True)

API_BASE_URL = "https://aicoreapi.onrender.com"
API_AUTH_SECRET = "dev-access-key-2026"

USERS = {
    "admin": "admin123",
    "betelhem": "access2026",
    "guest": "welcome"
}

if 'authenticated' not in st.session_state:
    st.session_state.authenticated = False

if not st.session_state.authenticated:
    _, col, _ = st.columns([0.5, 2, 0.5])
    with col:
        st.markdown("<h1 style='text-align: center;'>🔐 LinguistAI Login</h1>", unsafe_allow_html=True)
        with st.container():
            username = st.text_input("Username")
            password = st.text_input("Password", type="password")
            if st.button("Access Hub"):
                if username in USERS and USERS[username] == password:
                    st.session_state.authenticated = True
                    st.session_state.current_user = username
                    st.rerun()
                else:
                    st.error("Invalid Username or Password")
    st.stop()

st.sidebar.title(f"👤 {st.session_state.current_user.capitalize()}")
st.sidebar.write("Status: Secure Connection")
if st.sidebar.button("Logout System"):
    st.session_state.authenticated = False
    st.rerun()

st.title("🎙️ LinguistAI Hub")
st.write("Professional AI Suite for Voice and Text Linguistics")

tab1, tab2, tab3 = st.tabs(["🌐 Translation", "🧠 Analysis", "📊 Stats"])

with tab1:
    st.subheader("Smart Translation Suite")
    
    st.markdown('<div class="voice-box">', unsafe_allow_html=True)
    st.write("🎤 **Voice Dictation Mode**")
    st.caption("Click start, speak clearly, and click stop to transcribe.")
    v_input = speech_to_text(
        language='en',
        start_prompt="Start Recording",
        stop_prompt="Stop & Transcribe",
        key='stt_engine'
    )
    st.markdown('</div>', unsafe_allow_html=True)
    
    content = st.text_area("Input Text", value=v_input if v_input else "", placeholder="Transcript will appear here...", height=150)
    
    c1, c2 = st.columns([2, 1])
    with c1:
        lang = st.selectbox("Target Language", ["Amharic", "English", "French", "Spanish", "Arabic"])
    with c2:
        st.write("##")
        exec_trans = st.button("Execute Translation")

    if exec_trans:
        if content:
            try:
                headers = {"x-api-key": API_AUTH_SECRET}
                res = requests.post(f"{API_BASE_URL}/v1/process/translate", 
                                    json={"content": content, "target_lang": lang}, 
                                    headers=headers)
                if res.status_code == 200:
                    st.markdown(f'<div class="result-area"><strong>AI Result:</strong><br>{res.json()["result"]}</div>', unsafe_allow_html=True)
                else:
                    st.error("AI Engine Busy")
            except:
                st.error("Connection Lost")

with tab2:
    st.subheader("Contextual Intelligence")
    a_text = st.text_area("Analysis Data", height=200)
    if st.button("Generate Insights"):
        if a_text:
            try:
                res = requests.post(f"{API_BASE_URL}/v1/process/analyze", 
                                    json={"content": a_text}, 
                                    headers={"x-api-key": API_AUTH_SECRET})
                st.info(res.json()["analysis"])
            except:
                st.error("Analysis Failed")

with tab3:
    st.subheader("Performance Metrics")
    if st.button("Refresh Metrics"):
        try:
            res = requests.get(f"{API_BASE_URL}/v1/system/stats", headers={"x-api-key": API_AUTH_SECRET})
            data = res.json()
            st.metric("Total Requests", data["total_requests"])
            st.bar_chart(data["endpoint_distribution"])
        except:
            st.error("Data Unavailable")
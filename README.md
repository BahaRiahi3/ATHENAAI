# AthenaAI 🦉

AthenaAI is an intelligent study companion designed to help you master your reading materials. Upload PDFs, chat with them using advanced RAG (Retrieval-Augmented Generation), and generate flashcards to reinforce your learning.

## ✨ Features

- **📄 PDF Analysis**: Upload and process PDF documents to extract text and understanding.
- **💬 AI Chat**: Chat with your documents using a local LLM (Gemma 7b via Ollama). Ask questions, get summaries, and clarify concepts.
- **📚 Flashcard Generation**: Automatically generate study flashcards from your PDF content.
- **🧠 Smart Study**: Review flashcards with a spaced-repetition-inspired interface.
- **🔐 Secure Authentication**: User signup and login to save your sessions and progress.
- **🎨 Modern UI**: sleek, dark-themed interface built with React and Tailwind CSS.

## 🛠️ Tech Stack

### Frontend
- **Framework**: React 19 + Vite
- **Language**: TypeScript
- **Styling**: Tailwind CSS 4 + Radix UI
- **Icons**: Lucide React

### Backend
- **Framework**: FastAPI (Python)
- **Database**: SQLite (via SQLAlchemy)
- **Vector DB**: ChromaDB
- **AI/ML**:
    - **Ollama**: Local LLM inference (Gemma 7b)
    - **Marker**: High-accuracy PDF to Markdown conversion
    - **Sentence Transformers**: Text embeddings
    - **LangChain**: Text splitting and processing

## 🚀 Getting Started

### 🐳 Quick Start with Docker (Recommended)

The easiest way to run Athena AI is with Docker:

1. **Clone the repository**
   ```bash
   git clone https://github.com/BahaRiahi3/AthenaAI.git
   cd AthenaAI
   ```

2. **Set up environment**
   ```bash
   cp .env.example .env
   # Edit .env and add your OPENAI_API_KEY and other credentials
   ```

3. **Start with Docker**
   ```bash
   docker-compose up -d
   ```

4. **Access the app**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8000/docs

📖 See [DOCKER.md](DOCKER.md) for detailed Docker documentation.

---

### 🔧 Manual Setup (Alternative)

### Prerequisites

1.  **Node.js**: v18 or higher
2.  **Python**: v3.10 or higher
3.  **PostgreSQL**: v15 or higher
4.  **Ollama**: Installed and running ([Download Ollama](https://ollama.com/))
    - Pull the model: `ollama pull gemma:7b`

### Installation

1.  **Clone the repository**
    ```bash
    git clone https://github.com/BahaRiahi3/AthenaAI.git
    cd AthenaAI
    ```

2.  **Start the Application**
    We provide a convenient start script that sets up the backend virtual environment, installs dependencies, and starts both frontend and backend servers.

    ```bash
    ./start.sh
    ```

    *Alternatively, you can run them manually:*

    **Backend:**
    ```bash
    cd backend
    python -m venv venv
    source venv/bin/activate  # On Windows: venv\Scripts\activate
    pip install -r requirements.txt
    uvicorn main:app --reload
    ```

    **Frontend:**
    ```bash
    npm install
    npm run dev
    ```

3.  **Access the App**
    Open your browser and navigate to `http://localhost:5173`

## 📖 Usage

1.  **Sign Up**: Create an account to get started.
2.  **Upload**: Go to the Chat page and upload a PDF lecture or reading.
3.  **Chat**: Ask questions about the content. "What are the key takeaways?" "Explain the concept of X."
4.  **Flashcards**: Go to the Flashcards page to generate a study set from the uploaded PDF. Review them to test your knowledge.

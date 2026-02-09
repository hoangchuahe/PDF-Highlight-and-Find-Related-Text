# PDF Highlight and Find Related Text

A full-stack web application that allows users to view PDFs, highlight text, find semantically related text elsewhere in the document, and navigate to those locations.

## Features

### Frontend (React)
- ✅ PDF viewing with page navigation
- ✅ Text selection and highlighting
- ✅ Highlight management (create, view, delete)
- ✅ "Find Related" action for each highlight
- ✅ Related text results with page numbers and snippets
- ✅ Jump to matched locations with visual indication
- ✅ Loading states during search
- ✅ Empty states when no results found
- ✅ Responsive design

### Backend (Python/Flask)
- ✅ RESTful API for finding related text
- ✅ TF-IDF based semantic similarity matching
- ✅ Ranked results with confidence scores
- ✅ Page number and position tracking
- ✅ Error handling with meaningful responses

## Technology Stack

**Frontend:**
- React 18
- react-pdf for PDF rendering
- axios for HTTP requests
- CSS3 for styling

**Backend:**
- Python 3.8+
- FastAPI (modern async web framework)
- Uvicorn (ASGI server)
- PyPDF2 (PDF text extraction)
- scikit-learn (TF-IDF vectorization and similarity)
- NumPy (numerical operations)
- Pydantic (data validation)

## Installation & Setup

### Prerequisites
- Node.js 14+ and npm
- Python 3.8+
- pip

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Create a virtual environment (recommended):
```bash
python -m venv venv

# On macOS/Linux:
source venv/bin/activate
```

3. Install dependencies:
```bash
pip install -r requirements.txt
```

4. Run the FastAPI server:
```bash
python app.py
# Or use uvicorn directly:
# uvicorn app:app --reload --port 5000
```

The backend will run on `http://localhost:5000`

**API Documentation**: FastAPI automatically generates interactive API docs at:
- Swagger UI: `http://localhost:5000/docs`
- ReDoc: `http://localhost:5000/redoc`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm start dev
```

The frontend will run on `http://localhost:5173`

## Usage

1. **Upload a PDF**: Click "Upload PDF" button and select a PDF file from your computer

2. **Create Highlights**: 
   - Select text in the PDF viewer
   - Click "Create Highlight" in the toolbar that appears
   - The highlight will appear in the left panel

3. **Find Related Text**:
   - Click "Find Related" on any highlight in the left panel
   - Wait for the search to complete
   - Related text results will appear in the right panel

4. **Navigate to Results**:
   - Click "Jump to Location" on any result
   - The PDF will navigate to that page
   - A visual indicator will briefly highlight the location

## How It Works

### (a) How Related Results Are Computed

The backend uses **TF-IDF (Term Frequency-Inverse Document Frequency)** vectorization combined with **cosine similarity** to find semantically related text:

1. **Text Extraction**: The PDF is parsed using PyPDF2, extracting text from each page

2. **Chunking**: Text is split into sentences/chunks for more precise matching

3. **Vectorization**: Both the query (highlighted text) and all document chunks are converted to TF-IDF vectors
   - TF-IDF captures the importance of words in the context of the document
   - Common words (stopwords) are filtered out
   - Bi-grams (2-word phrases) are included for better context

4. **Similarity Calculation**: Cosine similarity is computed between the query vector and all chunk vectors
   - Cosine similarity measures the angle between vectors (0-1 scale)
   - Higher scores indicate more semantic similarity

5. **Ranking**: Results are sorted by similarity score, and top matches are returned

6. **Filtering**: Only matches above a minimum threshold (0.1) are included

7. **Confidence Score**: The cosine similarity score (0-1) is returned as a confidence metric

**Why TF-IDF?**
- Captures semantic meaning beyond simple keyword matching
- Fast computation, suitable for real-time search
- No external dependencies or API calls needed
- Works well for document-specific terminology

### (b) How the Frontend Locates and Renders Matched Areas

1. **Position Data**: The backend returns for each match:
   - Page number where the match was found
   - Text snippet for preview
   - Full matched text
   - Position offset within the page

2. **Navigation**: When user clicks "Jump to Location":
   - React state updates to change the current page (`setCurrentPage`)
   - react-pdf re-renders to show the target page

3. **Visual Indication**:
   - A jump target state is set with the match information
   - A blue overlay box appears on the page showing:
     - "Match found on this page" message
     - The matched text snippet
   - CSS animation (`pulse` keyframe) creates a glowing effect on the page
   - The indicator automatically disappears after 3 seconds

4. **Highlight Persistence**: 
   - Highlights are stored in React state
   - Each highlight tracks its page number
   - The UI remains in sync as users navigate

## API Endpoints

### `POST /api/find-related-multipart`

Find semantically related text in a PDF document.

**Request:**
- Method: POST
- Content-Type: multipart/form-data
- Body:
  - `file`: PDF file (binary)
  - `query`: Text to find related content for (string)

**Response:**
```json
{
  "success": true,
  "results": [
    {
      "page_number": 2,
      "snippet": "This is a preview of the matched text...",
      "full_match": "Complete matched sentence or paragraph",
      "confidence": 0.85,
      "position": 1234
    }
  ],
  "total_matches": 5
}
```

### `GET /health`

Health check endpoint.

**Response:**
```json
{
  "status": "healthy"
}
```

## Project Structure

```
pdf-highlighter/
├── backend/
│   ├── app.py              # Flask application and API endpoints
│   └── requirements.txt    # Python dependencies
│
├── frontend/
│   ├── public/
│   │   └── index.html      # HTML template
│   ├── src/
│   │   ├── App.js          # Main React component
│   │   ├── App.css         # Application styles
│   │   ├── index.js        # React entry point
│   │   └── index.css       # Global styles
│   └── package.json        # Node dependencies
│
└── README.md              # This file
```

## Bonus Features Implemented

✅ **Confidence Score**: Each match includes a confidence score (0-1) based on cosine similarity

✅ **Multiple Highlights**: Users can create and manage multiple highlights simultaneously

✅ **Improved Matching**: Uses TF-IDF with bi-grams for better semantic matching beyond simple keyword search

## FastAPI Advantages

This implementation uses **FastAPI** which provides:
- ✅ **Automatic API Documentation**: Interactive docs at `/docs` (Swagger UI) and `/redoc`
- ✅ **Type Safety**: Pydantic models for request/response validation
- ✅ **Better Performance**: Async support and faster than Flask
- ✅ **Modern Python**: Built on Python 3.8+ type hints
- ✅ **Auto Validation**: Request data is automatically validated

## Future Enhancements

- Persistent storage of highlights (local storage or database)
- Export highlights to text/JSON
- Advanced filtering (by confidence threshold, page range)
- Highlight different colors for categorization
- Full-text search across entire PDF
- Support for multiple PDFs
# BigQuery Release Notes Explorer

A beautiful, interactive web application to search, filter, explore, and bookmark Google Cloud BigQuery release notes. 

---

## 🌟 What the Application Does

The **BigQuery Release Notes Explorer** fetches the official Google Cloud BigQuery Release Notes Atom feed (`https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`), processes the raw XML, and organizes the releases into a highly readable, searchable dashboard.

Instead of displaying long blocks of daily logs, this application splits each release note into **individual, actionable updates** (such as specific Features, Issues, Changes, and Deprecations) so you can scan, filter, and track them easily.

### Key Features
* **Interactive Timeline View**: Scroll through a modern chronological feed of all releases with a visual timeline layout.
* **Grid Layout Option**: Switch to a grid view to scan multiple release cards at a glance.
* **Category Filtering**: Quickly filter notes by clicking on category tags like **Features**, **Issues**, **Changes**, **Deprecations**, or **Announcements**.
* **Real-time Keyword Search**: Type keywords into the search bar to find specific updates instantly.
* **Text Highlighting**: The application safely highlights your searched terms directly inside the descriptions without breaking links or formatting.
* **Personal Bookmarks**: Save important releases to your personal "Bookmarked Items" sidebar. These bookmarks are saved locally on your browser (via `localStorage`) and remain safe even if you refresh or close the page.
* **One-Click Markdown Exporter**: Copy any release note as pre-formatted Markdown to easily share updates with your team via Slack, Teams, or documentation.
* **Dark & Light Mode**: Toggle between a glowing dark theme and a clean light theme. The app remembers your preference.
* **Fast In-Memory Caching**: Implements a 10-minute cache on the server to ensure rapid page loads and prevent hitting Google's servers on every visit.

---

## 🛠️ How It Works

1. **Backend Fetching & Parsing (`app.py`)**:
   * When you load the page or click refresh, the backend makes an HTTP request to the Google Cloud feed.
   * It parses the XML structure and processes the CDATA HTML.
   * It uses a robust parser to segment individual headings (e.g. `<h3>Feature</h3>`) and groups the descriptions.
   * An in-memory cache stores the parsed JSON. If you refresh within 10 minutes, it serves from the cache for instant delivery.

2. **Frontend UI Rendering (`templates/index.html` & `static/css/style.css`)**:
   * Renders a responsive glassmorphic dashboard built using CSS custom variables to handle themes smoothly.
   * Shows a loading skeleton screen while the data is fetching to provide immediate visual feedback.

3. **Client-side Logic (`static/js/main.js`)**:
   * Manages user search inputs, active filter buttons, and sort orders (newest first / oldest first).
   * Parses the HTML structure of the release note to highlight matched search text.
   * Synchronizes bookmarked items with your browser's local storage.
   * Handles markdown exports by translating HTML lists, code tags, and links into clean markdown syntax.

---

## 🚀 How to Run the App

1. **Prerequisites**:
   Ensure you have Python 3 installed. You'll need `Flask` and `requests` libraries.
   ```bash
   pip install flask requests
   ```

2. **Start the Server**:
   From the project directory, run:
   ```bash
   python app.py
   ```

3. **Open in Browser**:
   Navigate to:
   ```
   http://127.0.0.1:5000
   ```

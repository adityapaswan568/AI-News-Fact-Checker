# AI-News-Fact-Checker

AI-News-Fact-Checker is a Flask-based web app and browser extension that helps detect misleading or false news by analyzing article text or URLs using NLP models and cross-checking claims against trusted sources.

## Features
- Analyze article text or URL input
- Credibility scoring and verdict (real / fake / biased)
- Explanations highlighting disputed claims
- Frontend web UI and a small browser extension (see `extension/`)

## Repo Structure
- `app.py` — Flask application entrypoint
- `templates/` — HTML templates for the web UI
- `static/` — frontend assets and `script.js`
- `extension/` — browser extension manifest and popup

## Requirements
- Python 3.9+
- See `requirements.txt` for Python package dependencies

## Installation
1. Create a virtual environment and activate it:

```bash
python -m venv venv
venv\Scripts\activate
```

2. Install dependencies:

```bash
pip install -r requirements.txt

```
## Dependencies
flask
flask_cors
requests
beautifulsoup4
python-dotenv


## Running Locally
```bash
python app.py
```
Then open `http://127.0.0.1:5000` in your browser.

## Browser Extension
The `extension/` folder contains a simple popup implementation that can be loaded into Chromium-based browsers for quick, in-page checks. Load it via the browser's "Load unpacked" extensions option.

## Author
- **Aditya Paswan** - [@adityapaswan568](https://github.com/adityapaswan568)


## License
This project does not specify a license.

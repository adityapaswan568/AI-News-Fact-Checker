import os
import requests
from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
from bs4 import BeautifulSoup
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

app = Flask(__name__)
CORS(app)  # Enable CORS for all routes to allow extension access

# Configuration
HF_API_KEY = os.getenv("HUGGINGFACE_API_KEY")
API_URL_CREDIBILITY = "https://router.huggingface.co/hf-inference/models/facebook/bart-large-mnli"
API_URL_BIAS = "https://router.huggingface.co/hf-inference/models/cardiffnlp/twitter-roberta-base-sentiment"

def query_hf_api(payload, api_url):
    """Sends a request to the Hugging Face Inference API."""
    headers = {"Authorization": f"Bearer {HF_API_KEY}"}
    try:
        response = requests.post(api_url, headers=headers, json=payload, timeout=35)
        response.raise_for_status() # Raise error for 4xx/5xx
        return response.json()
    except requests.exceptions.HTTPError as e:
        # Handle Hugging Face specific errors
        if response.status_code == 503:
             return {"error": "Model is loading", "estimated_time": response.json().get("estimated_time", 20)}
        return {"error": f"API Error: {str(e)}", "details": response.text}
    except Exception as e:
        return {"error": f"Connection Error: {str(e)}"}

def extract_text_from_url(url):
    """Extracts main text from a URL using BeautifulSoup."""
    try:
        # User-Agent to avoid 403/401 from anti-bot protections
        headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'}
        resp = requests.get(url, headers=headers, timeout=10)
        resp.raise_for_status()
        
        soup = BeautifulSoup(resp.content, 'html.parser')
        
        # Basic extraction: grab all paragraph text
        paragraphs = soup.find_all('p')
        text = ' '.join([p.get_text() for p in paragraphs])
        
        # Fallback if no paragraphs found, try body
        if not text:
            text = soup.body.get_text(separator=' ', strip=True) if soup.body else ""
            
        return text.strip()[:3000] # Truncate to avoid payload issues
    except Exception as e:
        print(f"Error scraping URL: {e}")
        return None

@app.route('/')
def home():
    return render_template('index.html')

@app.route('/how-it-works')
def how_it_works():
    return render_template('how-it-works.html')

@app.route('/about-models')
def about_models():
    return render_template('about-models.html')

@app.route('/analyze', methods=['POST'])
def analyze():
    """Analyzes text or URL for credibility and bias."""
    try:
        data = request.json
        if not data:
            return jsonify({"error": "Invalid JSON"}), 400

        text = data.get('text')
        url = data.get('url')

        if not text and not url:
             return jsonify({"error": "Please provide text or a URL."}), 400

        if url:
            scraped_text = extract_text_from_url(url)
            if not scraped_text:
                return jsonify({"error": "Failed to extract text from the provided URL. The site might be blocking bots."}), 400
            text = scraped_text

        if not text or len(text) < 10:
             return jsonify({"error": "Text is too short to analyze (min 10 chars)."}), 400

        # --- 1. Credibility Analysis (Zero-Shot using BART-MNLI) ---
        credibility_payload = {
            "inputs": text,
            "parameters": {"candidate_labels": ["reliable news", "unreliable fake news"]}
        }
        
        credibility_score = 50
        verdict = "Uncertain"
        
        cred_response = query_hf_api(credibility_payload, API_URL_CREDIBILITY)
        
        # Check for errors from our helper
        if 'error' in cred_response:
             err_msg = cred_response['error']
             if "Model is loading" in err_msg:
                 return jsonify({"error": "Model is loading, please try again in 20 seconds."}), 503
             print(f"Credibility API Issue: {err_msg}")
             # Decide whether to fail hard or fallback. 
             # Failing hard is better for the user to know something is wrong.
             return jsonify({"error": f"Transformation failed: {err_msg}"}), 500
        
        # Parse Zero-Shot Output
        # The API might verify return a dict with 'labels'/'scores' OR a list of dicts [{'label':..., 'score':...}]
        if isinstance(cred_response, dict):
            labels = cred_response.get('labels', [])
            scores = cred_response.get('scores', [])
            if labels and scores:
                score_map = dict(zip(labels, scores))
                reliable_conf = score_map.get('reliable news', 0)
                credibility_score = int(reliable_conf * 100)
        elif isinstance(cred_response, list):
            # Format: [{'label': 'reliable news', 'score': 0.9}, ...]
            # Note: Sometimes it's a list of lists if inputs is a list
            results = cred_response
            if results and isinstance(results[0], list):
                 results = results[0]
            
            for item in results:
                if isinstance(item, dict) and item.get('label') == 'reliable news':
                    credibility_score = int(item.get('score', 0) * 100)
                    break
        
        verdict = "Reliable" if credibility_score > 60 else "Unreliable"
        if 40 < credibility_score <= 60:
            verdict = "Mixed/Uncertain"

        # --- 2. Bias Analysis (Sentiment as Proxy) ---
        bias_payload = {"inputs": text[:512]} # Truncate for RoBERTa
        bias_label = "Neutral" # Default
        
        bias_response = query_hf_api(bias_payload, API_URL_BIAS)
        
        if isinstance(bias_response, list):
            # Normal response is list of lists of dicts or list of dicts
            results = bias_response[0] if isinstance(bias_response[0], list) else bias_response
            
            if isinstance(results, list): # Check again to be safe
                # [{'label': 'LABEL_0', 'score': 0.9}, ...]
                top = max(results, key=lambda x: x['score'])
                label_id = top['label']
                
                if label_id == 'LABEL_0':
                    bias_label = "Left-Leaning"
                elif label_id == 'LABEL_2':
                    bias_label = "Right-Leaning"
                else:
                    bias_label = "Neutral"

        return jsonify({
            "credibility_score": credibility_score,
            "bias_label": bias_label,
            "verdict": verdict
        })

    except Exception as e:
        print(f"Server Error: {e}")
        return jsonify({"error": f"Internal Server Error: {str(e)}"}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)

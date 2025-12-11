document.getElementById('checkBtn').addEventListener('click', async () => {
    const btn = document.getElementById('checkBtn');
    const loader = document.getElementById('loader');
    const resultDiv = document.getElementById('result');
    const errorDiv = document.getElementById('error');

    // Reset UI
    resultDiv.style.display = 'none';
    errorDiv.textContent = '';
    btn.disabled = true;
    loader.style.display = 'block';

    try {
        // Get current tab
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        // Scripting - Execute on the page to get text
        const result = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: () => {
                // Heuristic: Get text from paragraphs, fallback to body
                const paragraphs = Array.from(document.querySelectorAll('p')).map(p => p.innerText).join(' ');
                if (paragraphs.length > 500) return paragraphs;
                return document.body.innerText;
            }
        });

        const pageText = result[0].result;

        if (!pageText || pageText.length < 50) {
            throw new Error("Could not extract enough text from this page.");
        }

        // Send to Local Backend
        const response = await fetch('http://127.0.0.1:5000/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: pageText.substring(0, 3000) }) // Truncate
        });

        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error || "Server connection failed. Is app.py running?");
        }

        const data = await response.json();

        // Display Results
        displayResult(data);

    } catch (err) {
        errorDiv.textContent = err.message;
        if (err.message.includes("Failed to fetch")) {
            errorDiv.textContent = "Error: Cannot connect to localhost:5000. Make sure the Python app is running.";
        }
    } finally {
        btn.disabled = false;
        loader.style.display = 'none';
    }
});

function displayResult(data) {
    const resultDiv = document.getElementById('result');
    const verdictEl = document.getElementById('verdict');
    const scoreEl = document.getElementById('score');
    const biasEl = document.getElementById('bias');

    resultDiv.style.display = 'block';
    verdictEl.textContent = data.verdict;
    scoreEl.textContent = data.credibility_score;
    biasEl.textContent = data.bias_label;

    verdictEl.className = 'verdict'; // reset
    if (data.verdict === 'Reliable') verdictEl.classList.add('reliable');
    else if (data.verdict === 'Unreliable') verdictEl.classList.add('unreliable');
    else verdictEl.classList.add('uncertain');
}

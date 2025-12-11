document.addEventListener('DOMContentLoaded', () => {
    const analyzeBtn = document.getElementById('analyze-btn');
    const inputText = document.getElementById('input-text');
    const loadingDiv = document.getElementById('loading');
    const resultsDiv = document.getElementById('results');

    // Result Elements
    const verdictText = document.getElementById('verdict-text');
    const verdictBg = document.getElementById('verdict-bg');
    const verdictConf = document.getElementById('verdict-conf');

    const scoreText = document.getElementById('score-text');
    const scoreCircle = document.getElementById('score-circle');

    const biasBadge = document.getElementById('bias-badge');
    const biasBar = document.getElementById('bias-bar');

    analyzeBtn.addEventListener('click', async () => {
        const input = inputText.value.trim();
        if (!input) {
            alert("Please enter some text or a URL.");
            return;
        }

        const isUrl = /^(http|https):\/\/[^ "]+$/.test(input);
        const payload = isUrl ? { url: input } : { text: input };

        // Reset UI
        resultsDiv.classList.add('hidden');
        loadingDiv.classList.remove('hidden');
        analyzeBtn.disabled = true;
        analyzeBtn.classList.add('opacity-50', 'cursor-not-allowed');

        try {
            const response = await fetch('/analyze', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Analysis failed");
            }

            displayResults(data);

        } catch (error) {
            alert(error.message);
        } finally {
            loadingDiv.classList.add('hidden');
            analyzeBtn.disabled = false;
            analyzeBtn.classList.remove('opacity-50', 'cursor-not-allowed');
        }
    });

    function displayResults(data) {
        resultsDiv.classList.remove('hidden');

        // 1. Verdict & Confidence
        verdictText.textContent = data.verdict;
        verdictConf.textContent = data.credibility_score + '%'; // Using score as confidence proxy

        // Reset classes for background
        verdictBg.className = "md:w-3/5 p-8 flex flex-col justify-center border-b md:border-b-0 md:border-r border-slate-100 relative overflow-hidden transition-colors duration-500 text-white";

        // Apply Color Theme based on Verdict
        if (data.verdict === "Reliable") {
            verdictBg.classList.add("bg-gradient-to-br", "from-teal-500", "to-emerald-600");
        } else if (data.verdict === "Unreliable") {
            verdictBg.classList.add("bg-gradient-to-br", "from-red-500", "to-rose-600");
        } else {
            verdictBg.classList.add("bg-gradient-to-br", "from-amber-400", "to-orange-500");
        }

        // 2. Truth Score Gauge
        scoreText.textContent = data.credibility_score;
        const circumference = 351; // 2 * pi * 56
        const offset = circumference - (data.credibility_score / 100) * circumference;

        // Timeout to allow transition/animation to be visible after display:block
        setTimeout(() => {
            scoreCircle.style.strokeDashoffset = offset;
        }, 100);

        // Circle Color
        scoreCircle.classList.remove("text-teal-500", "text-red-500", "text-amber-500", "text-brand-600");
        if (data.credibility_score > 60) scoreCircle.classList.add("text-teal-500");
        else if (data.credibility_score < 40) scoreCircle.classList.add("text-red-500");
        else scoreCircle.classList.add("text-amber-500");

        // 3. Bias Meter
        // Logic: Left (Negative) -> 0-33%, Neutral -> 33-66%, Right (Positive) -> 66-100%
        // We will simplify visual placement

        let position = 50; // default middle
        let colorClass = "bg-slate-400";
        let label = data.bias_label;

        if (label.includes("Left")) {
            position = 25; // clearly left
            colorClass = "bg-blue-500";
            biasBadge.className = "px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-600 border border-blue-200 uppercase tracking-wide";
        } else if (label.includes("Right")) {
            position = 75; // clearly right
            colorClass = "bg-red-500";
            biasBadge.className = "px-3 py-1 rounded-full text-xs font-bold bg-red-50 text-red-600 border border-red-200 uppercase tracking-wide";
        } else {
            position = 50;
            colorClass = "bg-slate-400";
            biasBadge.className = "px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200 uppercase tracking-wide";
        }

        biasBadge.textContent = label;

        // Animate Bar
        biasBar.className = `h-full rounded-full transition-all duration-700 ease-out shadow-sm ${colorClass}`;

        // If it's a "bar" showing a range, we might want width. 
        // But for a "meter" needle logic, let's just create a block at that position.
        // Actually, let's make it a small indicator bar that moves.
        biasBar.style.width = "4px"; // needle-like
        // Adjust for centered needle:
        biasBar.style.marginLeft = `${position}%`;
        biasBar.style.width = "6px";
        biasBar.style.transform = "translateX(-50%)"; // Center exactly
    }
});

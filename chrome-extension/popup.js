document.addEventListener('DOMContentLoaded', () => {
    const resultContainer = document.getElementById('result-container');
    const urlDisplay = document.querySelector('#url-display .url-text');
    const checkButton = document.getElementById('checkButton');

    // Function to update the popup UI with the result
    function updatePopup(response, url) {
        urlDisplay.textContent = url; // Display the checked URL
        
        if (!response) {
            resultContainer.innerHTML = `<p class="error">Error: Could not get a response.</p>`;
            return;
        }

        if (response.label === 'phishing') {
            resultContainer.innerHTML = `<div class="result phishing"><span>🔴</span> Phishing Site</div>`;
        } else {
            resultContainer.innerHTML = `<div class="result safe"><span>🟢</span> Site is Safe</div>`;
        }
        
        if (response.reason) {
            const reasonEl = document.createElement('p');
            reasonEl.className = 'reason';
            reasonEl.textContent = `Note: ${response.reason}`;
            resultContainer.appendChild(reasonEl);
        }
    }

    // Function to get the current tab and check its URL
    function checkCurrentTab() {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs.length === 0) return;
            const currentTab = tabs[0];
            const url = currentTab.url;

            urlDisplay.textContent = url;
            resultContainer.innerHTML = `<p>Checking...</p>`;

            // Send a message to the service worker to check the URL
            chrome.runtime.sendMessage({ type: 'checkUrl', url: url }, (response) => {
                // The response comes from the service worker
                if (chrome.runtime.lastError) {
                    console.error(chrome.runtime.lastError);
                    resultContainer.innerHTML = `<p class="error">Could not connect to the extension.</p>`;
                } else {
                    updatePopup(response, url);
                }
            });
        });
    }
    
    // Run the check when the popup is opened
    checkCurrentTab();

    // Add click listener to the re-check button
    checkButton.addEventListener('click', checkCurrentTab);
});
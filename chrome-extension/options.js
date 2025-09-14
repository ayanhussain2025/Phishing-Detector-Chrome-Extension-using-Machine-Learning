document.addEventListener('DOMContentLoaded', () => {
    const apiUrlInput = document.getElementById('apiUrl');
    const saveButton = document.getElementById('save');
    const statusDiv = document.getElementById('status');
    const DEFAULT_API_URL = 'http://127.0.0.1:5000/predict';

    // Load saved settings when the page opens
    chrome.storage.sync.get(['apiUrl'], (result) => {
        apiUrlInput.value = result.apiUrl || DEFAULT_API_URL;
    });

    // Save settings when the button is clicked
    saveButton.addEventListener('click', () => {
        const apiUrl = apiUrlInput.value.trim();

        if (apiUrl) {
            chrome.storage.sync.set({ apiUrl: apiUrl }, () => {
                statusDiv.textContent = 'Settings saved successfully!';
                setTimeout(() => { statusDiv.textContent = ''; }, 3000);
            });
        }
    });
});
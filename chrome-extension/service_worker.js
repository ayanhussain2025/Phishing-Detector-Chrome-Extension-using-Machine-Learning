// Default API URL - point this to your deployed backend
const DEFAULT_API_URL = 'http://127.0.0.1:5000/predict';
let apiUrl = DEFAULT_API_URL;

// Simple in-memory cache for recent results
const cache = new Map();
const CACHE_EXPIRATION_MS = 5 * 60 * 1000; // 5 minutes

// Load the user-configured API URL from storage
chrome.storage.sync.get(['apiUrl'], (result) => {
  if (result.apiUrl) {
    apiUrl = result.apiUrl;
  }
});

// Listen for messages from content scripts or the popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'checkUrl' || request.type === 'pageLoad') {
    const url = request.url;

    // Sanitize URL
    if (!url || !url.startsWith('http')) {
      sendResponse({ label: 'safe', reason: 'Invalid URL' });
      return false; 
    }
    
    // Check cache first
    if (cache.has(url) && (Date.now() - cache.get(url).timestamp < CACHE_EXPIRATION_MS)) {
      sendResponse(cache.get(url).data);
      return true;
    }

    // Perform the phishing check
    checkPhishing(url).then(result => {
      // Cache the new result with a timestamp
      cache.set(url, { data: result, timestamp: Date.now() });
      sendResponse(result);
      
      // If phishing is detected, show a warning on the page
      if (result.label === 'phishing' && sender.tab) {
        chrome.scripting.executeScript({
          target: { tabId: sender.tab.id },
          function: showWarningBanner,
        });
      }
    });

    return true; // Keep the message channel open for the async response
  }
});

// The main function to check a URL for phishing
async function checkPhishing(url) {
  // 1. Run quick local rule-based checks first
  const ruleResult = runRuleBasedChecks(url);
  if (ruleResult) {
    return { label: 'phishing', url: url, reason: 'Local Rule Triggered: ' + ruleResult };
  }

  // 2. If no local rules triggered, call the backend API
  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: url }),
    });

    if (!response.ok) throw new Error(`API Error: ${response.statusText}`);

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Phishing Detector: API call failed.', error);
    // Fallback if the API is unreachable
    return { label: 'safe', url: url, reason: 'API unreachable. Could not perform full check.' };
  }
}

// Client-side heuristics for quick checks
function runRuleBasedChecks(url) {
  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname;

    // Rule: IP Address in URL
    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(hostname)) return 'IP Address Hostname';
    // Rule: Presence of '@' symbol
    if (parsedUrl.username || parsedUrl.password) return 'Contains @ Symbol';
    // Rule: URL Shorteners
    const shorteners = ["bit.ly", "tinyurl.com", "goo.gl", "t.co"];
    if (shorteners.some(s => hostname.includes(s))) return 'URL Shortener Detected';

  } catch (e) {
    // Invalid URL
    return 'Invalid URL';
  }
  return null; // No rules triggered
}

// This function is injected into the page to show the warning
function showWarningBanner() {
  const bannerId = 'phishing-warning-banner';
  if (document.getElementById(bannerId)) return;

  const banner = document.createElement('div');
  banner.id = bannerId;
  banner.textContent = '⚠️ Phishing Warning: This site is flagged as potentially dangerous.';
  Object.assign(banner.style, {
    backgroundColor: '#ff4d4d', color: 'white', padding: '15px',
    position: 'fixed', top: '0', left: '0', width: '100%',
    zIndex: '10000', textAlign: 'center', fontSize: '16px',
    boxShadow: '0 2px 5px rgba(0,0,0,0.3)'
  });
  document.body.prepend(banner);
}
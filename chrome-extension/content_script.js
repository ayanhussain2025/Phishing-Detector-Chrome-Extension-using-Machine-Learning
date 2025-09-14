// Send the page URL to the service worker for checking as soon as the page starts loading.
// This ensures that the check happens automatically without user interaction.
chrome.runtime.sendMessage({
  type: 'pageLoad',
  url: window.location.href
});
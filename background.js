async function openPanel(tabId) {
  await chrome.scripting.insertCSS({ target: { tabId }, files: ['styles.css'] });
  await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
  await chrome.tabs.sendMessage(tabId, { type: 'TOGGLE_PANEL' });
}

chrome.action.onClicked.addListener(async (tab) => {
  try {
    if (/^https:\/\/(?:www\.)?(?:x\.com|twitter\.com)\//.test(tab.url || '')) {
      await openPanel(tab.id);
      return;
    }
    const created = await chrome.tabs.create({ url: 'https://x.com/home' });
    const onUpdated = async (tabId, changeInfo) => {
      if (tabId !== created.id || changeInfo.status !== 'complete') return;
      chrome.tabs.onUpdated.removeListener(onUpdated);
      try { await openPanel(tabId); } catch (error) { console.error('Tweet Silici paneli açılamadı:', error); }
    };
    chrome.tabs.onUpdated.addListener(onUpdated);
  } catch (error) {
    console.error('Tweet Silici paneli açılamadı:', error);
  }
});

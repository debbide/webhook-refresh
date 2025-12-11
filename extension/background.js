// Firefox 兼容版本 - 使用 browser API

// 兼容 Chrome 和 Firefox
const browserAPI = typeof browser !== 'undefined' ? browser : chrome;

// 轮询状态
let pollInterval = null;
let lastMessageId = '0';

// 连接状态
let connectionStatus = 'disconnected';

// 刷新历史记录
let refreshHistory = [];

// 从存储中获取服务器地址并连接
async function initConnection() {
  const result = await browserAPI.storage.local.get('serverUrl');
  if (result.serverUrl) {
    connect(result.serverUrl);
  }
}

// 建立连接（轮询模式）
function connect(url) {
  stopPolling();
  startPolling(url);
}

// 轮询模式
function startPolling(baseUrl) {
  const pollUrl = baseUrl.replace(/\/$/, '') + '/poll';

  updateStatus('connected');
  console.log('[Webhook Refresh] Polling started:', pollUrl);

  pollInterval = setInterval(async () => {
    try {
      const response = await fetch(`${pollUrl}?since=${lastMessageId}`);
      const data = await response.json();

      if (data.type === 'refresh' && data.id) {
        lastMessageId = data.id;
        await refreshTabs(data.url, data.match || 'exact');
      }
    } catch (err) {
      console.error('[Webhook Refresh] Poll error:', err);
    }
  }, 1000);
}

function stopPolling() {
  if (pollInterval) {
    clearInterval(pollInterval);
    pollInterval = null;
  }
}

// 刷新匹配的标签页
async function refreshTabs(targetUrl, matchMode) {
  const tabs = await browserAPI.tabs.query({});
  let refreshedCount = 0;

  for (const tab of tabs) {
    if (!tab.url) continue;

    let shouldRefresh = false;
    if (matchMode === 'prefix') {
      shouldRefresh = tab.url.startsWith(targetUrl);
    } else {
      const tabUrlWithoutHash = tab.url.split('#')[0];
      const targetUrlWithoutHash = targetUrl.split('#')[0];
      shouldRefresh = tabUrlWithoutHash === targetUrlWithoutHash;
    }

    if (shouldRefresh) {
      await browserAPI.tabs.reload(tab.id);
      refreshedCount++;
    }
  }

  // 记录刷新历史
  const record = {
    url: targetUrl,
    match: matchMode,
    count: refreshedCount,
    time: new Date().toISOString()
  };
  refreshHistory.unshift(record);
  refreshHistory = refreshHistory.slice(0, 20);

  await browserAPI.storage.local.set({ refreshHistory });
  console.log(`[Webhook Refresh] Refreshed ${refreshedCount} tab(s) for ${targetUrl}`);
}

// 更新连接状态
function updateStatus(status) {
  connectionStatus = status;
  browserAPI.storage.local.set({ connectionStatus: status });
}

// 监听来自 popup 的消息
browserAPI.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'connect') {
    browserAPI.storage.local.set({ serverUrl: message.url });
    lastMessageId = '0';
    connect(message.url);
    sendResponse({ success: true });
  } else if (message.type === 'disconnect') {
    stopPolling();
    updateStatus('disconnected');
    sendResponse({ success: true });
  } else if (message.type === 'getStatus') {
    sendResponse({ status: connectionStatus });
  }
  return true;
});

// 初始化
initConnection();

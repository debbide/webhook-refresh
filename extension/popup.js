// Compatible with Chrome and Firefox
const browserAPI = typeof browser !== 'undefined' ? browser : chrome;

// DOM elements
const serverUrlInput = document.getElementById('serverUrl');
const connectBtn = document.getElementById('connectBtn');
const clearBtn = document.getElementById('clearBtn');
const statusIndicator = document.getElementById('statusIndicator');
const statusText = document.getElementById('statusText');
const historyList = document.getElementById('historyList');

// Status text mapping
const STATUS_MAP = {
    connected: 'Online',
    connecting: 'Connecting...',
    disconnected: 'Offline',
    error: 'Error',
    failed: 'Failed'
};

// Initialize
async function init() {
    const result = await browserAPI.storage.local.get('serverUrl');
    if (result.serverUrl) {
        serverUrlInput.value = result.serverUrl;
    }

    updateStatus();
    loadHistory();

    browserAPI.storage.onChanged.addListener((changes, area) => {
        if (area === 'local') {
            if (changes.connectionStatus) {
                setStatus(changes.connectionStatus.newValue);
            }
            if (changes.refreshHistory) {
                renderHistory(changes.refreshHistory.newValue || []);
            }
        }
    });
}

async function updateStatus() {
    const result = await browserAPI.storage.local.get('connectionStatus');
    setStatus(result.connectionStatus || 'disconnected');
}

function setStatus(status) {
    statusIndicator.className = 'status-indicator ' + status;
    statusText.textContent = STATUS_MAP[status] || status;

    if (status === 'connected') {
        connectBtn.textContent = 'Disconnect';
        connectBtn.classList.add('disconnect');
    } else {
        connectBtn.textContent = 'Connect';
        connectBtn.classList.remove('disconnect');
    }
}

async function loadHistory() {
    const result = await browserAPI.storage.local.get('refreshHistory');
    renderHistory(result.refreshHistory || []);
}

function renderHistory(history) {
    if (!history || history.length === 0) {
        historyList.innerHTML = '<div class="empty-state">No records</div>';
        return;
    }

    historyList.innerHTML = history.map(item => {
        const time = new Date(item.time).toLocaleString('en-US', {
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });

        return `
      <div class="history-item">
        <div class="history-url">${escapeHtml(item.url)}</div>
        <div class="history-meta">
          <span class="history-badge">${item.match === 'prefix' ? 'Prefix' : 'Exact'}</span>
          <span>${item.count} tab(s)</span>
          <span>${time}</span>
        </div>
      </div>
    `;
    }).join('');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

connectBtn.addEventListener('click', async () => {
    const result = await browserAPI.storage.local.get('connectionStatus');

    if (result.connectionStatus === 'connected') {
        browserAPI.runtime.sendMessage({ type: 'disconnect' });
    } else {
        const url = serverUrlInput.value.trim();
        if (!url) {
            serverUrlInput.focus();
            return;
        }
        browserAPI.runtime.sendMessage({ type: 'connect', url });
    }
});

clearBtn.addEventListener('click', async () => {
    await browserAPI.storage.local.set({ refreshHistory: [] });
    browserAPI.runtime.sendMessage({ type: 'clearHistory' });
    renderHistory([]);
});

serverUrlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        connectBtn.click();
    }
});

init();

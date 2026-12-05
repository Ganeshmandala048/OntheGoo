const TOKEN_KEY = 'onthegoo_auth_token';
const LEGACY_TOKEN_KEY = 'onthego_token';

// Clear any old demo-era token so real Sign In / Create Account is shown
if (typeof window !== 'undefined' && localStorage.getItem(LEGACY_TOKEN_KEY)) {
  localStorage.removeItem(LEGACY_TOKEN_KEY);
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function connectRealtime(onEvent) {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${proto}//${window.location.host}/ws`;
  let ws;
  let closed = false;

  function open() {
    if (closed) return;
    ws = new WebSocket(wsUrl);
    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        onEvent(msg);
      } catch {
        // ignore malformed message
      }
    };
    ws.onclose = () => {
      if (!closed) {
        setTimeout(open, 2500);
      }
    };
  }

  open();
  return () => {
    closed = true;
    ws?.close();
  };
}

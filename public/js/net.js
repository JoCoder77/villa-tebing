// WebSocket wrapper: named message handlers, and automatic reconnects.
export class Net {
  constructor(room) {
    const q = room ? `?room=${encodeURIComponent(room)}` : '';
    this.url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws${q}`;
    this.on = {};
    this.tries = 0;
    this.open();
  }

  open() {
    const ws = (this.ws = new WebSocket(this.url));
    ws.onopen = () => { this.tries = 0; this.on.open?.(); };
    ws.onmessage = (e) => { const m = JSON.parse(e.data); this.on[m.t]?.(m); };
    ws.onclose = () => {
      this.on.close?.();
      setTimeout(() => this.open(), Math.min(6000, 500 * 2 ** this.tries++));
    };
  }

  send(t, data) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify({ t, ...data })); }
}

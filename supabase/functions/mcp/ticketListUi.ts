// Ticket-list MCP App. Follows the same single-file pattern as taskListUi.ts:
// template, styles, and glue. Plain vanilla JS — no external scripts, because
// host CSPs (e.g. Claude.ai) only allow 'self' + 'unsafe-inline' for scripts.

export const TICKET_LIST_UI_URI = "ui://atomic-crm/ticket-list";

export const TICKET_LIST_HTML = /*html*/ `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-src 'none'">
<title>Tickets</title>
<style>
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  html, body { margin:0; padding:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; font-size:14px; background:transparent; color:#111; }
  body { padding:8px 4px; overflow:hidden; }
  .ticket { display:flex; align-items:flex-start; gap:10px; padding:10px 12px; border:1px solid rgba(128,128,128,0.25); border-radius:8px; margin-bottom:8px; background:rgba(0,0,0,0.02); transition:opacity 0.2s ease; }
  .ticket.resolved { opacity:0.45; }
  .ticket.updating { opacity:0.7; }
  .ticket-content { flex:1; min-width:0; }
  .ticket-header { display:flex; align-items:center; gap:8px; }
  .ticket-title { font-weight:500; white-space:pre-wrap; word-break:break-word; }
  .status-dot { width:8px; height:8px; min-width:8px; border-radius:50%; display:inline-block; }
  .status-dot.open { background:#f59e0b; }
  .status-dot.resolved { background:#10b981; }
  .ticket-meta { margin-top:3px; font-size:12px; color:#6b7280; display:flex; flex-wrap:wrap; gap:10px; align-items:center; }
  .pill { display:inline-block; padding:1px 6px; border-radius:4px; background:rgba(128,128,128,0.22); color:#374151; }
  .contact { color:#2563eb; font-weight:500; }
  a.contact { text-decoration:none; }
  a.contact:hover { text-decoration:underline; }
  .resolve-btn { padding:4px 10px; border:1px solid #10b981; border-radius:6px; background:transparent; color:#10b981; font-size:12px; font-weight:500; cursor:pointer; white-space:nowrap; transition:background 0.15s, opacity 0.15s; }
  .resolve-btn:hover:not(:disabled) { background:rgba(16,185,129,0.12); }
  .resolve-btn:disabled { opacity:0.4; cursor:default; }
  .resolved-mark { display:inline-flex; align-items:center; gap:4px; font-size:12px; color:#10b981; font-weight:500; white-space:nowrap; }
  .resolved-mark::before { content:"\\2713"; }
  .empty { text-align:center; color:#6b7280; padding:16px 8px; }
  .error { padding:8px 10px; border-radius:6px; border:1px solid rgba(220,38,38,0.4); background:rgba(220,38,38,0.08); color:#dc2626; font-size:12px; margin-bottom:8px; }
  html.dark body { color:#f5f5f5; }
  html.dark .ticket { background:rgba(255,255,255,0.04); }
  html.dark .ticket-meta { color:#b8b8b8; }
  html.dark .pill { color:#e5e5e5; }
  html.dark .contact { color:#93c5fd; }
  html.dark .empty { color:#b8b8b8; }
  html.dark .error { color:#f87171; }
  html.dark .resolve-btn { color:#34d399; border-color:#34d399; }
  html.dark .resolve-btn:hover:not(:disabled) { background:rgba(52,211,153,0.15); }
  html.dark .resolved-mark { color:#34d399; }
  @media (prefers-color-scheme: dark) {
    html:not(.light) body { color:#f5f5f5; }
    html:not(.light) .ticket { background:rgba(255,255,255,0.04); }
    html:not(.light) .ticket-meta { color:#b8b8b8; }
    html:not(.light) .pill { color:#e5e5e5; }
    html:not(.light) .contact { color:#93c5fd; }
    html:not(.light) .empty { color:#b8b8b8; }
    html:not(.light) .error { color:#f87171; }
    html:not(.light) .resolve-btn { color:#34d399; border-color:#34d399; }
    html:not(.light) .resolve-btn:hover:not(:disabled) { background:rgba(52,211,153,0.15); }
    html:not(.light) .resolved-mark { color:#34d399; }
  }
</style>
</head>
<body>
<div id="app"></div>
<script>
(() => {
  const CRM_BASE_URL = '__CRM_BASE_URL__';

  // -------- JSON-RPC plumbing over postMessage --------
  const pending = new Map();
  const RPC_TIMEOUT_MS = 10000;
  let nextId = 1;

  const post = (msg) => window.parent.postMessage(msg, '*');

  const rpc = (method, params) => new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => {
      if (!pending.has(id)) return;
      pending.delete(id);
      reject(new Error("RPC timeout after " + RPC_TIMEOUT_MS + "ms: " + method));
    }, RPC_TIMEOUT_MS);
    pending.set(id, { resolve, reject, timer });
    post({ jsonrpc: '2.0', id, method, params });
  });

  // -------- State --------
  let tickets = [];
  let errorMsg = '';
  let ready = false;
  const updating = Object.create(null);

  // -------- Rendering (vanilla DOM) --------
  const root = document.getElementById('app');

  const contactUrl = (id) =>
    CRM_BASE_URL ? CRM_BASE_URL + '/#/contacts/' + id + '/show' : '';

  const formatDate = (value) => {
    const d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const el = (tag, attrs, children) => {
    const node = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v === true ? '' : String(v));
      }
    }
    if (children) {
      for (const c of children) {
        if (c == null || c === false) continue;
        node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      }
    }
    return node;
  };

  const render = () => {
    root.replaceChildren();

    if (errorMsg) {
      root.appendChild(el('div', { class: 'error', text: errorMsg }));
    }

    if (!ready) {
      root.appendChild(el('div', { class: 'empty', text: 'Waiting for data\\u2026' }));
      return;
    }

    if (!tickets.length) {
      root.appendChild(el('div', { class: 'empty', text: 'No tickets.' }));
      return;
    }

    for (const t of tickets) {
      const isResolved = !!t.resolved_at;
      const upd = !!updating[t.id];

      const classes = ['ticket'];
      if (isResolved) classes.push('resolved');
      if (upd) classes.push('updating');

      // Status dot
      const dotClass = 'status-dot ' + (isResolved ? 'resolved' : 'open');

      // Header: status dot + title
      const header = el('div', { class: 'ticket-header' }, [
        el('span', { class: dotClass, title: t.status || (isResolved ? 'resolved' : 'open') }),
        el('span', { class: 'ticket-title', text: t.title || '(no title)' }),
      ]);

      // Meta line
      const meta = [];
      if (t.contact_name && t.contact_id && contactUrl(t.contact_id)) {
        meta.push(el('a', {
          class: 'contact',
          href: contactUrl(t.contact_id),
          target: '_blank',
          rel: 'noopener noreferrer',
          text: t.contact_name,
        }));
      } else if (t.contact_name) {
        meta.push(el('span', { class: 'contact', text: t.contact_name }));
      }
      if (t.company_name) meta.push(el('span', { text: t.company_name }));
      if (t.priority) meta.push(el('span', { class: 'pill', text: t.priority }));
      if (t.product_name) meta.push(el('span', { text: t.product_name }));
      if (t.created_at) meta.push(el('span', { text: formatDate(t.created_at) }));

      // Action: resolve button or resolved mark
      let action;
      if (isResolved) {
        action = el('span', { class: 'resolved-mark', text: 'Resolved' });
      } else {
        action = el('button', {
          type: 'button',
          class: 'resolve-btn',
          disabled: upd,
          text: upd ? 'Resolving\\u2026' : 'Resolve',
          onclick: () => resolveTicket(t),
        });
      }

      const card = el('div', { class: classes.join(' ') }, [
        el('div', { class: 'ticket-content' }, [
          header,
          meta.length ? el('div', { class: 'ticket-meta' }, meta) : null,
        ]),
        action,
      ]);

      root.appendChild(card);
    }
  };

  // -------- Actions --------
  const resolveTicket = (t) => {
    if (t.resolved_at || updating[t.id]) return;
    updating[t.id] = true;
    render();
    rpc('tools/call', { name: 'resolve_ticket', arguments: { id: t.id } })
      .then((result) => {
        updating[t.id] = false;
        if (result && result.isError) {
          errorMsg = (result.content && result.content[0] && result.content[0].text) || 'Failed to resolve ticket';
        } else {
          errorMsg = '';
          t.resolved_at = new Date().toISOString();
          t.status = 'resolved';
        }
        render();
      })
      .catch((e) => {
        updating[t.id] = false;
        errorMsg = 'Could not resolve ticket: ' + ((e && e.message) || String(e));
        render();
      });
  };

  const extractTickets = (result) => {
    if (!result) return null;
    const sc = result.structuredContent;
    if (Array.isArray(sc)) return sc;
    if (sc && Array.isArray(sc.tickets)) return sc.tickets;
    const text = result.content && result.content[0] && result.content[0].text;
    if (typeof text === 'string' && text.length > 0) {
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) return parsed;
        if (parsed && Array.isArray(parsed.tickets)) return parsed.tickets;
      } catch (_) {
        // fall through
      }
    }
    return null;
  };

  const applyToolResult = (result) => {
    const extracted = extractTickets(result);
    if (extracted) {
      tickets = extracted;
      errorMsg = '';
    } else {
      tickets = [];
      errorMsg = 'Could not extract ticket list from tool result';
    }
    ready = true;
    render();
  };

  const applyToolInput = (input) => {
    const args = input && input.arguments;
    if (args && Array.isArray(args.tickets)) {
      tickets = args.tickets;
      errorMsg = '';
      ready = true;
      render();
    }
  };

  // -------- Bootstrap --------
  window.addEventListener('message', (event) => {
    if (event.source !== window.parent) return;
    const m = event.data;
    if (!m || m.jsonrpc !== '2.0') return;
    if (m.id !== undefined && m.method === undefined) {
      const w = pending.get(m.id);
      if (!w) return;
      pending.delete(m.id);
      clearTimeout(w.timer);
      if (m.error) w.reject(new Error(m.error.message || 'RPC error'));
      else w.resolve(m.result);
      return;
    }
    if (m.method === 'ui/notifications/tool-result') {
      applyToolResult(m.params);
    } else if (
      m.method === 'ui/notifications/tool-input-partial' ||
      m.method === 'ui/notifications/tool-input'
    ) {
      applyToolInput(m.params);
    } else if (
      m.method === 'ui/notifications/host-context-changed' ||
      m.method === 'ui/notifications/theme'
    ) {
      const theme = m.params && m.params.theme;
      if (theme) {
        const cl = document.documentElement.classList;
        cl.toggle('dark', theme === 'dark');
        cl.toggle('light', theme === 'light');
      }
    }
  });

  let lastReportedHeight = 0;
  const reportSize = () => {
    const h = Math.max(
      document.body.scrollHeight,
      document.body.offsetHeight,
      document.documentElement.scrollHeight,
      document.documentElement.offsetHeight,
    );
    const height = h + 2;
    if (height === lastReportedHeight) return;
    lastReportedHeight = height;
    post({
      jsonrpc: '2.0',
      method: 'ui/notifications/size-changed',
      params: { width: document.documentElement.clientWidth, height },
    });
  };

  render();

  // -------- Spec-compliant MCP Apps handshake --------
  rpc('ui/initialize', {
    protocolVersion: '2025-06-18',
    appInfo: { name: 'atomic-crm-ticket-list', version: '1.0.0' },
    appCapabilities: {
      tools: { listChanged: false },
      availableDisplayModes: ['inline'],
    },
  })
    .then((result) => {
      const theme = result && result.hostContext && result.hostContext.theme;
      if (theme) {
        const cl = document.documentElement.classList;
        cl.toggle('dark', theme === 'dark');
        cl.toggle('light', theme === 'light');
      }
      post({ jsonrpc: '2.0', method: 'ui/notifications/initialized', params: {} });
      if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(reportSize).observe(document.body);
      }
    })
    .catch((e) => {
      errorMsg = 'Failed to initialize MCP App: ' + ((e && e.message) || e);
      render();
    });
})();
</script>
</body>
</html>
`;

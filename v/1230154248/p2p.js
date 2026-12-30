// Multiplayer direct între browsere (WebRTC), fără cont și fără server propriu.
// Cine e pe același wifi are aceeași adresă publică, deci intră singur în aceeași cameră. Cu #cod în link se joacă și de la distanță.
(() => {
  const id = 'j' + Math.random().toString(36).slice(2, 12),
    P = new Map(),
    L = [],
    C = [],
    conns = new Map();
  let mine = {},
    on = false,
    peer = null,
    hub = null,
    host = false,
    room = '',
    gen = 0,
    ht = 0;
  const mk = (peer, presence) => ({
    peer,
    presence,
    sameTab: peer === id,
    isMe: peer === id,
    kind: 'viewer',
    by: null,
    guest: false,
  });
  P.set(id, mk(id, {}));
  const fire = (left) => {
      const peers = [...P.values()];
      for (const f of L) f({ peers, left, joined: [], updated: [] });
    },
    state = (v) => {
      if (on !== v) {
        on = v;
        for (const f of C) f(v);
      }
    };
  const FL = [],
    rt = (o, q) => {
      const d = performance.now() - q;
      if (!(d >= 0 && d < 3000)) return;
      (o.R ??= []).push(d);
      if (o.R.length > 8) o.R.shift();
      o.rtt = Math.min(...o.R);
    },
    HB = {};
  // pachet scurt: doar mișcarea, de 60 de ori pe secundă; restul vine rar, în prezență
  const fast = (m, from) => {
    const e = P.get(m.i);
    if (!e || m.i === id || !m.f || typeof m.f !== 'object') return;
    const own = ((from || HB).rtt || 16) / 2,
      l = own + (Number.isFinite(m.d) ? Math.min(300, Math.max(0, m.d)) : 0);
    e.lat = l;
    for (const f of FL) f(e, m.f, l);
    if (host && conns.size > 1) {
      const o = { i: m.i, f: m.f, d: own };
      for (const c of conns.values()) if (c !== from) send(c, o);
    }
  };
  const send = (c, m) => {
      if (c.open && (c.dataChannel?.bufferedAmount || 0) < 40000) c.send(m);
    },
    gone = (i) => {
      const p = P.get(i);
      if (p && i !== id) {
        P.delete(i);
        fire([p]);
      }
    };
  const hear = (m, from) => {
    if (from) from.t = Date.now();
    else ht = Date.now();
    if (!m || typeof m !== 'object') return;
    if (Number.isFinite(m.q)) {
      const c = from || hub;
      if (c) send(c, { r: m.q });
    }
    if (Number.isFinite(m.r)) {
      rt(from || HB, m.r);
      return;
    }
    if (m.f) {
      fast(m, from);
      return;
    }
    if (typeof m.l === 'string') {
      gone(m.l);
      return;
    }
    if (typeof m.i !== 'string' || m.i === id || m.i.length > 20 || !m.p || typeof m.p !== 'object') return;
    P.set(m.i, mk(m.i, m.p));
    fire([]);
    if (host) {
      if (from) from.pid = m.i;
      for (const c of conns.values()) if (c !== from) send(c, m);
    }
  };
  // adresa publică, aflată prin STUN; din ea fac doar un cod scurt
  const wifi = () =>
    new Promise((ok) => {
      let r,
        t = setTimeout(() => done(''), 4000);
      const done = (v) => {
        clearTimeout(t);
        try {
          r.close();
        } catch (e) {}
        ok(v);
      };
      try {
        r = new RTCPeerConnection({
          iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }],
        });
        r.createDataChannel('x');
        r.onicecandidate = (e) => {
          if (!e.candidate) return done('');
          const m = / (\d+\.\d+\.\d+\.\d+) \d+ typ srflx/.exec(e.candidate.candidate);
          if (m) done(m[1]);
        };
        r.createOffer().then((o) => r.setLocalDescription(o));
      } catch (e) {
        done('');
      }
    });
  const code = (s) => {
    let h = 2166136261;
    for (const c of 'munte:' + s) {
      h ^= c.charCodeAt(0);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(36);
  };
  const again = (g, ms = 900 + Math.random() * 1200) => {
    if (g !== gen) return;
    gen++;
    const p = peer;
    peer = null;
    hub = null;
    host = false;
    conns.clear();
    try {
      p?.destroy();
    } catch (e) {}
    const left = [...P.values()].filter((x) => !x.sameTab);
    for (const x of left) P.delete(x.peer);
    if (left.length) fire(left);
    state(false);
    setTimeout(start, ms);
  };
  // puls la o secundă: așa se vede repede cine a închis pagina, chiar dacă fereastra lui e în fundal
  setInterval(() => {
    const n = Date.now();
    if (host) {
      for (const c of [...conns.values()])
        if (n - c.t > 12000) {
          c.close();
          c.emit('close');
        } else send(c, { h: 1, q: performance.now() });
    } else if (hub?.open) {
      send(hub, { h: 1, q: performance.now() });
      if (n - ht > 12000) again(gen, 200 + Math.random() * 900);
    }
  }, 1000);
  // primul venit ține camera; ceilalți se leagă la el. Dacă pleacă, altul îi ia locul
  function start() {
    const g = gen,
      name = 'drum-de-munte-' + room;
    host = false;
    const p = (peer = new Peer(name, OPT));
    p.on('open', () => {
      if (g !== gen) return;
      host = true;
      state(true);
    });
    p.on('connection', (c) => {
      if (conns.size >= 7) {
        c.close();
        return;
      }
      c.on('open', () => {
        c.t = Date.now();
        conns.set(c.connectionId, c);
        for (let k = 0; k < 5; k++) setTimeout(() => send(c, { h: 1, q: performance.now() }), 60 + k * 70);
        for (const x of P.values()) if (x.presence?.t) send(c, { i: x.peer, p: x.presence });
      });
      c.on('data', (m) => hear(m, c));
      const end = () => {
        if (!conns.delete(c.connectionId)) return;
        if (c.pid) {
          gone(c.pid);
          for (const o of conns.values()) send(o, { l: c.pid });
        }
      };
      c.on('close', end);
      c.on('error', end);
    });
    p.on('error', (e) => {
      if (g !== gen) return;
      if (e.type === 'unavailable-id') {
        try {
          p.destroy();
        } catch (x) {}
        join(g, name);
      } else if (e.type !== 'peer-unavailable') again(g, 3000);
    });
    p.on('disconnected', () => {
      if (g === gen && !p.destroyed)
        setTimeout(() => {
          if (g === gen && !p.destroyed) p.reconnect();
        }, 1500);
    });
  }
  function join(g, name) {
    const p = (peer = new Peer(OPT)),
      t = setTimeout(() => again(g), 16000);
    p.on('error', () => {
      clearTimeout(t);
      again(g);
    });
    p.on('open', () => {
      const c = (hub = p.connect(name, { serialization: 'json', reliable: false }));
      c.on('open', () => {
        clearTimeout(t);
        ht = Date.now();
        HB.R = null;
        HB.rtt = 0;
        state(true);
        send(c, { i: id, p: mine });
        for (let k = 0; k < 5; k++)
          setTimeout(
            () => {
              if (hub === c) send(c, { h: 1, q: performance.now() });
            },
            60 + k * 70,
          );
      });
      c.on('data', (m) => hear(m, null));
      c.on('close', () => again(g));
      c.on('error', () => again(g));
    });
  }
  const OPT = { debug: 0 };
  if (location.search) history.replaceState(null, '', location.pathname + location.hash);
  const api = {
    presence: async (p) => {
      for (const k in p)
        if (p[k] === null) delete mine[k];
        else mine[k] = p[k];
      P.set(id, mk(id, mine));
      const m = { i: id, p: mine };
      if (host) for (const c of conns.values()) send(c, m);
      else if (hub) send(hub, m);
    },
    fast: (o) => {
      const m = { i: id, f: o };
      if (host) for (const c of conns.values()) send(c, m);
      else if (hub) send(hub, m);
    },
    onFast: (f) => {
      FL.push(f);
    },
    onPeers: (f) => {
      L.push(f);
      queueMicrotask(() => f({ peers: [...P.values()], left: [], joined: [], updated: [] }));
      return () => L.splice(L.indexOf(f) >>> 0, 1);
    },
    peers: () => [...P.values()],
    connected: () => on,
    onConnection: (f) => {
      C.push(f);
      queueMicrotask(() => f(on));
      return () => C.splice(C.indexOf(f) >>> 0, 1);
    },
  };
  window.claude = { use: async (n) => (n === 'room' ? api : null) };
  const go = async () => {
    const h = /^#([a-z0-9]{3,12})$/.exec(location.hash);
    room = h ? 'c-' + h[1] : 'w-' + code((await wifi()) || 'singur-' + Math.random());
    gen++;
    try {
      peer?.destroy();
    } catch (e) {}
    peer = hub = null;
    conns.clear();
    start();
  };
  go();
  addEventListener('hashchange', go);
  addEventListener('pagehide', () => {
    try {
      peer?.destroy();
    } catch (e) {}
  });
  addEventListener('DOMContentLoaded', () => {
    const b = document.createElement('button');
    b.textContent = 'Copy invite link';
    document.querySelector('#menu .opt').append(b);
    b.onclick = () => {
      const c = /^#([a-z0-9]{3,12})$/.exec(location.hash)?.[1] || Math.random().toString(36).slice(2, 7);
      location.hash = c;
      const u = location.href;
      (navigator.clipboard?.writeText(u) || Promise.reject()).then(
        () => (b.textContent = 'Link copied'),
        () => (b.textContent = u),
      );
    };
  });
})();

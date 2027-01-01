/* The wire to the program around the board, which owns the note; this page only sends messages. VS Code gives it a line of its own; anywhere else the page is a frame and speaks to its parent. */
window.REVELIO_WIRE = (() => {
  const framed = typeof acquireVsCodeApi !== 'function', host = framed ? { postMessage: (m) => parent.postMessage(m, '*'), getState: () => null, setState: (s) => parent.postMessage({ type: 'keep', ...s }, '*') } : acquireVsCodeApi(), kept = host.getState() || {}, asks = new Map(); let n = 0, sent = '', told = '', board = null; const send = (m) => host.postMessage(m);
  addEventListener('message', (e) => { const m = e.data || {};
    if (m.type === 'sync') void board.sync({ ...m, cam: m.cam || (kept.id === m.id ? kept.cam : null) });
    else if (m.type === 'say') { sent = ''; board.say(); }
    else if (m.type === 'go') board.goTo(m.id);
    else if (m.type === 'choice') board.choose(m.choice);
    else if (m.type === 'edited' && asks.has(m.ask)) { asks.get(m.ask)(m.result); asks.delete(m.ask); } });
  /* keys the board has no use for belong to the program around it, which hears nothing of what is pressed in a frame */
  if (framed) { document.documentElement.classList.add('framed'); addEventListener('pointerdown', () => host.postMessage({ type: 'touch' }), true); addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || /^F\d+$/.test(e.key)) setTimeout(() => { if (!e.defaultPrevented) host.postMessage({ type: 'key', key: e.key, code: e.code, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey, shiftKey: e.shiftKey }); }); }); }
  return {
    connect(b) { board = b; send({ type: 'ready' }); },
    report(seen) { const s = JSON.stringify(seen); if (s !== sent) { sent = s; send({ type: 'seen', seen }); } },
    /* what is wrong with this board's drawings belongs to the board, whether he is looking at it or not; after every check it is written again, so its time tells that it holds */
    faults(all, checked) { const s = JSON.stringify(all); if (checked || s !== told) { told = s; send({ type: 'faults', all }); } },
    keep(id, cam) { host.setState({ id, cam }); }, move: (id, at) => send({ type: 'move', id, at }), remove: (ids) => send({ type: 'remove', ids }), copy: (text) => send({ type: 'copy', text }), choose: (choice) => send({ type: 'choice', choice }), look: (id, png, place) => send({ type: 'look', id, png, place }),
    edit: (id, base, text) => new Promise((done) => { asks.set(++n, done); send({ type: 'edit', ask: n, id, base, text }); }),
  };
})();

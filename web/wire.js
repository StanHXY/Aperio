/* The wire inside VS Code: the extension host owns the folder, this page only sends messages. */
window.REVELIO_WIRE = (() => {
  const host = acquireVsCodeApi(), kept = host.getState() || {}, asks = new Map(); let n = 0, sent = '', told = '', board = null; const send = (m) => host.postMessage(m);
  addEventListener('message', (e) => { const m = e.data || {};
    if (m.type === 'sync') void board.sync({ ...m, cam: kept.id === m.id ? kept.cam : null });
    else if (m.type === 'say') { sent = ''; board.say(); }
    else if (m.type === 'edited' && asks.has(m.ask)) { asks.get(m.ask)(m.result); asks.delete(m.ask); } });
  return {
    connect(b) { board = b; send({ type: 'ready' }); },
    report(seen) { const s = JSON.stringify(seen); if (s !== sent) { sent = s; send({ type: 'seen', seen }); } },
    /* what is wrong with this board's drawings belongs to the board, whether he is looking at it or not; after every check it is written again, so its time tells that it holds */
    faults(all, checked) { const s = JSON.stringify(all); if (checked || s !== told) { told = s; send({ type: 'faults', all }); } },
    keep(id, cam) { host.setState({ id, cam }); }, move: (id, at) => send({ type: 'move', id, at }), remove: (ids) => send({ type: 'remove', ids }), copy: (text) => send({ type: 'copy', text }), look: (id, png, place) => send({ type: 'look', id, png, place }),
    edit: (id, base, text) => new Promise((done) => { asks.set(++n, done); send({ type: 'edit', ask: n, id, base, text }); }),
  };
})();

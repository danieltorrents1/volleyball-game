// Ways to reach a room. Each opens a line { send(text or bytes), close() } and reports to up(), data() and down().

/** Over the network to the game server that sent us this page. */
export const socketLine = (url) => ({ up, data, down }) => {
  const ws = new WebSocket(url);
  ws.binaryType = 'arraybuffer';
  ws.onopen = up;
  ws.onmessage = (e) => data(typeof e.data === 'string' ? e.data : new Uint8Array(e.data));
  ws.onclose = down;
  // A phone that has changed networks may never hear that the old connection is dead.
  let heard = performance.now();
  ws.addEventListener('message', () => (heard = performance.now()));
  const watch = setInterval(() => {
    if (document.hidden) heard = performance.now();
    else if (performance.now() - heard > 12000 && ws.readyState === 1 && ws.bufferedAmount > 0) ws.close();
  }, 2000);
  ws.addEventListener('close', () => clearInterval(watch));
  return {
    send: (msg) => {
      // Old inputs are worth nothing: rather skip some than let them queue up.
      if (ws.readyState === 1 && (typeof msg === 'string' || ws.bufferedAmount < 2000)) ws.send(msg);
    },
    close: () => ws.close(1000),
  };
};

/** To a room in this very page, for practice and for the phone that hosts. */
export const localLine = (room) => ({ up, data, down }) => {
  let client = null;
  const line = {
    send: (msg) => client && room.receive(client, msg),
    close: () => {
      if (client) room.disconnect(client);
      client = null;
    },
  };
  queueMicrotask(() => {
    client = room.connect({
      send: data,
      buffered: () => 0,
      rtt: () => 0,
      close: () => {
        line.close();
        down();
      },
    });
    up();
  });
  return line;
};

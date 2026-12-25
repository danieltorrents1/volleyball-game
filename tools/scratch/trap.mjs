Error.stackTraceLimit = 40;
for (const name of ['Float64Array', 'Float32Array', 'Uint8Array', 'Int16Array', 'Uint16Array', 'ArrayBuffer']) {
  const Real = globalThis[name];
  let bytes = 0;
  globalThis[name] = new Proxy(Real, {
    construct(T, args, N) {
      const a = Reflect.construct(T, args, N === globalThis[name] ? T : N);
      bytes += a.byteLength;
      if (bytes > 6e8) { console.log(name, bytes, args.map((x) => typeof x === 'object' ? x?.constructor?.name : x), new Error('here').stack); process.exit(3); }
      return a;
    },
  });
}

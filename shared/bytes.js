// Numbers packed into bytes, lowest byte first. The only file that knows how this platform stores bytes: every
// method matches one function of Roblox's `buffer` library (writeu8, writei16, writef32...).

export class Writer {
  /** Writes into bytes that exist already, or into fresh ones: `target` is a Uint8Array or a size. */
  constructor(target) {
    const bytes = typeof target === 'number' ? new Uint8Array(target) : target;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    this.at = 0;
  }

  u8(v) {
    this.view.setUint8(this.at, v);
    this.at += 1;
  }

  i8(v) {
    this.view.setInt8(this.at, v);
    this.at += 1;
  }

  u16(v) {
    this.view.setUint16(this.at, v, true);
    this.at += 2;
  }

  i16(v) {
    this.view.setInt16(this.at, v, true);
    this.at += 2;
  }

  u32(v) {
    this.view.setUint32(this.at, v, true);
    this.at += 4;
  }

  f32(v) {
    this.view.setFloat32(this.at, v, true);
    this.at += 4;
  }

  /** A copy of everything written so far. */
  done() {
    return new Uint8Array(this.view.buffer.slice(0, this.at));
  }
}

/** Reads the same numbers back. Reading past the end throws a RangeError. */
export class Reader {
  constructor(bytes) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    this.at = 0;
  }

  get left() {
    return this.view.byteLength - this.at;
  }

  u8() {
    this.at += 1;
    return this.view.getUint8(this.at - 1);
  }

  i8() {
    this.at += 1;
    return this.view.getInt8(this.at - 1);
  }

  u16() {
    this.at += 2;
    return this.view.getUint16(this.at - 2, true);
  }

  i16() {
    this.at += 2;
    return this.view.getInt16(this.at - 2, true);
  }

  u32() {
    this.at += 4;
    return this.view.getUint32(this.at - 4, true);
  }

  f32() {
    this.at += 4;
    return this.view.getFloat32(this.at - 4, true);
  }
}

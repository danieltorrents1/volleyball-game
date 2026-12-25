import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encodeQR, qrToTerminal } from '../shared/qr.js';

const NEWS =
  'Good evening. The 18:05 is cancelled because of a swan on the line. Please queue quietly, tut if you must, and b' +
  'lame the weather. A replacement rickshaw will call at all stops. That will be £9 please. 🦢';
/** The first n bytes of the news. */
const cut = (n) => new TextDecoder().decode(new TextEncoder().encode(NEWS).subarray(0, n));

/** One code for each version from 1 to 10, row by row. Two independent decoders (jsQR and ZXing) have read them all. */
const GOLDEN = [
  ['Mind the gap', '/hv8E9BuqLt1VduvrsFlB/qv4B8AvgvlD2xCvR3qguRtOYB04/ggUFWsusod16cup4kEuk/osQA='],
  ['http://192.168.1.23:3000', '/jI/wSaQbq4rt1uF26si7BbtB/qq/gG2AL5dvkzfILCXTXa4ER+nQ7/KUCralVcR1gm/jPoAcUc/jivwUjGbqd/l1F3e6iELBBF5/uV/gA=='],
  [
    'http://192.168.178.123:3000',
    '/mnT/BFDUG62rLt1AdXbrvEuwUPxB/qqr+ARogC+W2vizsyUTKwKYMt1TSxgjtY8n4lUix6YiAGnoudTdCZgTLdvygiZYgVNKmAL+4BbvH/4P2' +
      'uQXK0RuoMP/dct6C6/DLUE8Tsv6goGAA==',
  ],
  [
    cut(62),
    '/iCVv8E50lBuqMVLt1Oqdduqy9rsFzlhB/qqqv4BAngAvkZuvkwMadJr1HCXU5ME6Mvsl62dbwXpJ8mkOW0Zvyuvot1qyWAFWpJk4MqhVJnkrO' +
      '91fJWVqEXJMgtUkd158khtknlK+YBeOkd/gnFq0FBAsXuvNC+F1AOu/uvEuIkEJQ4k/uzB0QA=',
  ],
  [
    cut(84),
    '/ghZ6/wTlGSQbq0pxLt1BIfl26qL8K7BZcJZB/qqqq/gHsGTAL4cXvPkAtn8KgePYA124zYMUC3mLAzvGrVe7JHO1jBcqShhgqN3v0L3/kAEqE' +
      'kLqOMmDwLPWhwp5HY0b7TnXNCD3NY6y3EAgpXqrn/Cxu3nZehAYKhqBV9xQm1gmup0Nf+ASl7ca/h2GitwWjPzE7rZ+//91aXqfu67WyBXBOZM' +
      'Oh/s9DUXgA==',
  ],
  [
    cut(100),
    '/jW7B7/BPxUIEG6zI6KLt12VXMXbrCHw+uwVtSTlB/qqqqr+ARBNBQC+S8A0PnZRmdHeSYAapCOILOHVUa7stC5gNuJsaTnOfkhAQ1xx5D00m7' +
      'fi27UCxghusbTauXOGogG1bMdToCyYT0A2SC+Mb8rOpLDocFofCDGKdy/I9QZWC0vB99aFEI6By72whXqI8ASHyCeJESl/zj3IOmgRAT8NMSir' +
      'Ssj1+wBn3IVH/51ovGvQWgABcZuoonxPtdVKymAu6sKAUvEE18sFav7vSPVSAA==',
  ],
  [
    cut(122),
    '/iMUVkv8E4UvspBuogwitLt1jN1ENdupLf1jrsFi1FjhB/qqqqqv4B73FXUAvmp/l2PiCOYAMOt93us9Gt1aosM1qfCyD34iAWZliquMp2qaN8' +
      'XsgB+0M9P869Zj0gMTwXzyNMFsoz44fo3CIWD5d8D73vlA+ER/pGMMZarVqsSrVxK5Fd0fT+Cvth+Ei9XYuCId5IicWwzahAW1pN/inh9w2NyO' +
      '7+vGjOuOiIC1243wuxrODufRwgmVTPaaPMhCt4IIS3jwCks/JOmn3/wQ+QBPhGnEZ/iH6sDrUFeJE9cduqvvl2+d1lxMPI7urQ+ZHg0Edlg7K8' +
      '/q4jwRSQA=',
  ],
  [
    cut(140),
    '/tc667y/wQZ5ocPQbq1aOZFrt0Z6DiKl26MH/vuC7BZesbGRB/qqqqqq/gBGTFXRAKNg1+7OEsYbKKYKil3fjvE3Mqi1a5l5i6pl+cq64smB/f' +
      'AmKiaLsVd0MmoLW70BGpMLv5aCvyyQHCsmBg9j7C3hcVY0C1yfm+GuN9VMutLCRa8vhCoOvzg/k3fiUcisWxMaqrL2quqt3EbzGCzGS/TO/XN+' +
      'u5uigfr8n6m0n573HAbuDuAkgro8pOVm+9HRg0MX2KJDVxj/MAZGmRqmE3b6t/knKjgxFPURtq34H0rvlllP+IgoDI0fxQf0EqrhlgBR82jib/' +
      'fvj/mAfEkSbsZ/oZKpFmqwTFZHsXGLpT++v7/d0kf0ikZi6pdK1xL9BMAxGTuI/uSWKsrMgA==',
  ],
  [
    cut(180),
    '/g5R/l0j/BF21wVZkG6iKTWwJLt1+rDSsNXbqfp/oNYuwXjeRDaxB/qqqqqqr+AWgbFQGAC+IAD7WAvh4vO48GME84EIVWmFoTo8i4kraJK3yt' +
      'IhkppUSUN9hjCPXoSmgKxLirEcOBi2C1u1YL8PKbYNo7T4LwPd0O4BLLWpOB4LneNmiHuYG3Ty2waZx80muNVvpikEq1sKghKaVL7I/7iw+ilP' +
      't8bQPHhjx+qrIutcgr2RcesVAxGr+v+Pkef6bjTPk4Y+ycp5qGD+BI4ymIBI+9pOzDxTaEglyQQ7smtGVPpwmx3EMXuL7EULdys0DwzV1pNugd' +
      'nVLnTu3TMbYakEExpdqHw/Qv6q8ZNsKDSnc7ly64z3/64eDqA4wVs7g0c1gSeCT+eG+gBY80cmtH/5EvahzmuQW4oR0rsYusmc/14PpdUAarLj' +
      '6m6yzz0ahHcEluQVR+Gv7jV+RtBqAA==',
  ],
  [
    NEWS,
    '/k8Hx4uvP8EX3XA1jJBus8kH5r3Lt1zhgPcOJduv4/vgihLsFbtvE3wRB/qqqqqqqv4B+GPFL9UAvjO0fxk2PnTx2MHOkO9oyoTQGIfs2hD82l' +
      'j7Hf+6wK8jgyICT/Tr+klMoYoNSNXMesWw0zb1of01sqaiB18xEbqp3+vGPO/1/KSkGsfI05X841glk/5ziGM26yEE42IeBEvOtu4Eex/9fpHT' +
      '+GO9x1O9KxfHJgokEExEMeNAduf796d//ce/0R4YnFhV0WiscYKxwwqQxIIvEGeMbr97Z/itO+wJdlsBg1ruAxb/u1kwzSKhkUGGOCEAhU11+o' +
      'X06C2/EbRRPsm/wqH0k2mlhkWd2Kugr8jPtnnsOVVpRHFBR9KcVgLdHV0w3AZyesmAMGLC4579nIGzXLQYURQ5reX6bTPEhkmW7fpdKMPKFplv' +
      'u0X/Si3xCj0xjVZeAlb2fioW+IBJGdEOPET/nxCa/oWr0FIFFFo1cWupAi/zwW+F1/lZaGuiUuuE4AmufxkEODoNI/mk/vE8UR108QA=',
  ],
];

test('every version comes out exactly as it should', () => {
  GOLDEN.forEach(([text, golden], i) => {
    const qr = encodeQR(text);
    assert.equal(qr.size, 21 + i * 4);
    const bits = Buffer.from(golden, 'base64');
    let wrong = 0;
    for (let k = 0; k < qr.size ** 2; k++) {
      if (qr.get(k % qr.size, Math.floor(k / qr.size)) !== Boolean(bits[k >> 3] & (128 >> (k & 7)))) wrong++;
    }
    assert.equal(wrong, 0, `version ${i + 1}: ${wrong} wrong modules`);
  });
});

test('the smallest version that fits is used, and too much text is refused', () => {
  const capacity = [14, 26, 42, 62, 84, 106, 122, 152, 180, 213];
  capacity.forEach((n, i) => {
    assert.equal(encodeQR('x'.repeat(n)).size, 21 + i * 4, `${n} bytes`);
    if (i < 9) assert.equal(encodeQR('x'.repeat(n + 1)).size, 25 + i * 4, `${n + 1} bytes`);
  });
  assert.equal(encodeQR('').size, 21);
  assert.equal(encodeQR('£'.repeat(8)).size, 25, 'bytes count, not characters');
  assert.throws(() => encodeQR('x'.repeat(214)), RangeError);
});

test('everything outside the code is light', () => {
  const qr = encodeQR('http://192.168.1.23:3000');
  for (let i = -3; i < qr.size + 3; i++) {
    assert.ok(!qr.get(i, -1) && !qr.get(-1, i) && !qr.get(i, qr.size) && !qr.get(qr.size, i));
  }
  assert.ok(qr.get(0, 0) && qr.get(qr.size - 1, 0) && qr.get(0, qr.size - 1));
});

test('the picture for terminals shows every module, with a quiet zone, in black on white', () => {
  for (const [text] of GOLDEN) {
    const qr = encodeQR(text);
    const lines = qrToTerminal(qr).split('\n');
    const shown = [];
    for (const line of lines) {
      const [, body] = /^\x1b\[30;107m([ ▀▄█]+)\x1b\[0m$/.exec(line);
      assert.equal(body.length, qr.size + 4);
      shown.push([...body].map((c) => c === '▀' || c === '█'), [...body].map((c) => c === '▄' || c === '█'));
    }
    assert.ok(shown.length >= qr.size + 4);
    shown.forEach((row, y) => row.forEach((dark, x) => assert.equal(dark, qr.get(x - 2, y - 2), `${x}, ${y}`)));
  }
});

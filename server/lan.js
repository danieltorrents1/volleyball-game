// Finds the address friends should open: the one this computer has on the Wi-Fi or hotspot they share.
import { createSocket } from 'node:dgram';
import os from 'node:os';

/** Tunnels and mobile data. The people in the room are not on the other end, even if all internet traffic goes there. */
const TUNNELS = new RegExp(
  [
    '^(tun|tap|utun|wg|ppp|ipsec|gif|stf|zt|feth|ham|warp|bnep|bt-?pan|pan\\d)', // Linux, macOS, Android
    'tailscale|zerotier|wireguard|openvpn|vpn|nordlynx|mullvad|proton|hamachi|radmin|cloudflare|wintun|tap-windows',
    'bluetooth|cellular|mobile broadband',
    '^(rmnet|ccmni|pdp|wwan|clat|v4-|seth|umts)', // mobile data on Android and Linux
  ].join('|'),
  'i',
);
/** Networks that exist only inside this computer, for virtual machines and containers. */
const VIRTUAL = new RegExp(
  [
    'virtualbox|vboxnet|vmware|vmnet|vethernet|hyper-?v|wsl|docker|podman|parallels|loopback|npcap|sandbox',
    '^(br-|veth|virbr|vnic|lxc|lxd|cni|flannel|cali|kube|nerdctl|colima|lima|dummy|bridge\\d{3})',
  ].join('|'),
  'i',
);
/** The same two, by the maker's part of the hardware address, for adapters with names like "Ethernet 3". */
const TUNNEL_MACS = /^00:ff:/i;
const VIRTUAL_MACS = /^(0a:00:27|08:00:27|00:50:56|00:0c:29|00:05:69|00:1c:14|00:15:5d|00:1c:42|52:54:00|00:16:3e|02:42:)/i;

/** Internet Sharing on a Mac. It has the same kind of adapter as a virtual machine, but its own addresses. */
const isMacSharing = (address, name) => /^bridge\d/.test(name) && /^192\.168\.[2-9]\.1$/.test(address);

/** Is this a hotspot, which somebody switched on for this very purpose? Every system has its own addresses for them. */
const isHotspot = (address, name) =>
  /^(172\.20\.10|192\.168\.43|192\.168\.137)\./.test(address) || // iPhone, Android, Windows
  /^10\.42\.\d+\.1$/.test(address) || // Linux with NetworkManager
  /^(ap\d|swlan|softap|ap_br)/.test(name) || // newer Androids pick any address, but not any name
  isMacSharing(address, name);

/** From the most to the least likely kind of address on a home network. */
const RANGES = [
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^10\./,
  /^(?!169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|192\.0\.0\.)/, // some universities hand out public ones
  /^169\.254\./, // two computers on one cable: no router gave out addresses
  /./, // shared by a phone company or a VPN
];

/**
 * Puts the IPv4 addresses of os.networkInterfaces() in order, best first, as { address, name, kind }.
 * kind is 'hotspot', 'lan', 'virtual' (virtual machines, containers) or 'tunnel' (VPN, mobile data).
 * `routed` is the address used to reach the internet, if known: a network with a way out is a real one.
 */
export function rankAddresses(interfaces, routed = null) {
  const found = [];
  for (const [name, entries] of Object.entries(interfaces)) {
    for (const { address, family, internal, mac = '', netmask } of entries || []) {
      if (internal || (family !== 'IPv4' && family !== 4) || found.some((f) => f.address === address)) continue;
      const kind = kindOf({ address, name, mac, netmask, routed });
      const place = { hotspot: 0, lan: 10, virtual: 20, tunnel: 30 }[kind] + RANGES.findIndex((r) => r.test(address));
      found.push({ address, name, kind, place: place - (address === routed ? 0.5 : 0) });
    }
  }
  return found.sort((a, b) => a.place - b.place).map(({ address, name, kind }) => ({ address, name, kind }));
}

function kindOf({ address, name, mac, netmask, routed }) {
  // Nobody can be next door on a network with room for one.
  if (TUNNELS.test(name) || TUNNEL_MACS.test(mac) || netmask === '255.255.255.255') return 'tunnel';
  if ((VIRTUAL.test(name) || VIRTUAL_MACS.test(mac)) && !isMacSharing(address, name)) {
    // A virtual switch can sit in front of the real network card, and then it is the way to the internet.
    return address === routed ? 'lan' : 'virtual';
  }
  return isHotspot(address, name) ? 'hotspot' : 'lan';
}

/** The address this computer would use to talk to `target`. Connecting a UDP socket looks up the route and sends nothing. */
async function addressTowards(target) {
  const socket = createSocket('udp4');
  try {
    return await new Promise((resolve, reject) => {
      socket.on('error', reject);
      socket.connect(9, target, (error) => (error ? reject(error) : resolve(socket.address().address)));
    });
  } catch {
    return null;
  } finally {
    socket.close();
  }
}

/**
 * All addresses, best first. Some Android phones do not let programs list the network adapters (Termux): there, try
 * the way to the internet and every network a hotspot might use, and see which of them this phone is on itself.
 */
export async function findAddresses({ list = os.networkInterfaces, towards = addressTowards } = {}) {
  const routed = await towards('8.8.8.8');
  try {
    const ranked = rankAddresses(list(), routed);
    if (ranked.length) return ranked;
  } catch {
    // Not allowed: carry on below.
  }
  const near = [];
  for (let i = 0; i < 256; i++) {
    const address = await towards(`192.168.${i}.1`);
    if (address?.startsWith(`192.168.${i}.`)) near.push(address);
  }
  if (!near.length && routed) near.push(routed);
  return rankAddresses({ unknown: near.map((address) => ({ address, family: 'IPv4', internal: false })) }, routed);
}

/** The addresses worth showing: the real ones, or whatever there is if none of them looks real. */
export function worthShowing(ranked) {
  const real = ranked.filter((a) => a.kind === 'hotspot' || a.kind === 'lan');
  return (real.length ? real : ranked).map((a) => a.address);
}

import net from 'node:net';

export const api = Number(process.env.DOKAY_PORT ?? 4319);
export const web = Number(process.env.DOKAY_WEB_PORT ?? 3000);
export const host = '127.0.0.1';
export async function available(port) {
  if (!Number.isInteger(port) || port < 1 || port > 65535 || api === web) return false;
  return new Promise(resolve => {
    const socket = net.createServer();
    socket.once('error', () => resolve(false));
    socket.listen(port, host, () => socket.close(() => resolve(true)));
  });
}

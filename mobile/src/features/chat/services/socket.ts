
import { io, Socket } from 'socket.io-client';

const SOCKET_URL = process.env.EXPO_PUBLIC_SERVER!;

export const socket: Socket = io(
  `${SOCKET_URL}/chat`,
  {
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    timeout: 10000,
    transports: ['websocket'],
  },
);

let currentToken: string | null = null;

export const connectSocket = (token: string) => {
    if (currentToken === token && socket.connected) {
        return;
    }

    const tokenChanged = currentToken !== token;
    currentToken = token;

    socket.auth = { token };

    if (tokenChanged && socket.connected) {
        socket.disconnect();
    }

    if (!socket.connected) {
        socket.connect();
    }
};

export const disconnectSocket = () => {
    currentToken = null;
    socket.auth = {};
    socket.disconnect();
};

import { io } from "socket.io-client";

export const connectWS = () => {
  const socket = io(`${import.meta.env.VITE_BASE_URL}`, {
    autoConnect: false,
    auth: (callback) => {
      callback({ token: globalThis.localStorage?.getItem("token") || "" });
    },
  });

  socket.on("connect_error", (error) => {
    if (error?.data?.code === "AUTH_REQUIRED") {
      socket.disconnect();
      globalThis.dispatchEvent?.(
        new globalThis.CustomEvent("auth:unauthorized"),
      );
    }
  });

  return socket;
};

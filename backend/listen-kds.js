const { io } = require("socket.io-client");

const socket = io("http://localhost:4000", {
  transports: ["websocket", "polling"],
});

socket.on("connect", () => {
  console.log("Connected:", socket.id);
  ["BEV", "GRILL", "FRYER", "KITCHEN", "MAIN", "DESSERT", "BAR", "GENERAL"].forEach((stationCode) => {
    socket.emit("join:kds", { stationCode });
  });
});

socket.on("joined:room", (payload) => {
  console.log("JOINED:", payload);
});

socket.onAny((eventName, ...args) => {
  if (eventName !== "joined:room") {
    console.log("EVENT:", eventName, JSON.stringify(args));
  }
});

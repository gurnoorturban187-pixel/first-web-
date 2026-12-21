// PlayNova multiplayer lobby client. The server handles room membership over WebSockets.
(() => {
  const status = document.getElementById("connectionStatus");
  const createBtn = document.getElementById("createRoomBtn");
  const joinBtn = document.getElementById("joinRoomBtn");
  const leaveBtn = document.getElementById("leaveRoomBtn");
  const codeInput = document.getElementById("roomCodeInput");
  const roomInfo = document.getElementById("roomInfo");
  if (!status) return;\n  if (!window.io) { setStatus("Backend not deployed", false); roomInfo.textContent = "Deploy the PlayNova Node server to enable multiplayer."; return; }

  const socket = window.io(window.PLAYNOVA_API_URL || window.location.origin, { transports: ["websocket", "polling"] });
  let activeRoom = null;

  const setStatus = (text, online) => {
    status.textContent = text;
    status.dataset.online = String(Boolean(online));
  };
  const showRoom = (result) => {
    activeRoom = result.code;
    roomInfo.textContent = `Room ${result.code} · ${result.players}/4 players`;
    codeInput.value = result.code;
    leaveBtn.hidden = false;
  };
  socket.on("connect", () => setStatus("Live server connected", true));
  socket.on("disconnect", () => setStatus("Reconnecting…", false));
  socket.on("connect_error", () => setStatus("Server unavailable", false));
  socket.on("room:update", data => {
    if (activeRoom === data.code) roomInfo.textContent = `Room ${data.code} · ${data.players}/4 players`;
  });
  createBtn.addEventListener("click", () => {
    socket.emit("room:create", result => {
      if (result.ok) showRoom(result);
      else roomInfo.textContent = result.error;
    });
  });
  joinBtn.addEventListener("click", () => {
    const code = codeInput.value.trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(code)) {
      roomInfo.textContent = "Enter a 4-character room code.";
      return;
    }
    socket.emit("room:join", code, result => {
      if (result.ok) showRoom(result);
      else roomInfo.textContent = result.error;
    });
  });
  leaveBtn.addEventListener("click", () => {
    socket.emit("room:leave");
    activeRoom = null;
    roomInfo.textContent = "You left the room.";
    leaveBtn.hidden = true;
  });
})();

// PlayNova multiplayer lobby client.
(() => {
  const status = document.getElementById("connectionStatus");
  const createBtn = document.getElementById("createRoomBtn");
  const joinBtn = document.getElementById("joinRoomBtn");
  const leaveBtn = document.getElementById("leaveRoomBtn");
  const codeInput = document.getElementById("roomCodeInput");
  const roomInfo = document.getElementById("roomInfo");
  if (!status || !roomInfo) return;

  const setStatus = (message, online) => {
    status.textContent = message;
    status.dataset.online = String(Boolean(online));
  };

  if (!window.io) {
    setStatus("Backend not deployed", false);
    roomInfo.textContent = "The PlayNova server is not available yet.";
    return;
  }

  const socket = window.io(window.PLAYNOVA_API_URL || window.location.origin, {
    transports: ["websocket", "polling"],
    timeout: 10000
  });
  let activeRoom = null;

  const showRoom = result => {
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

  createBtn?.addEventListener("click", () => {
    createBtn.disabled = true;
    socket.timeout(5000).emit("room:create", (error, result) => {
      createBtn.disabled = false;
      if (error) return roomInfo.textContent = "Server did not respond. Try again.";
      if (result?.ok) showRoom(result);
      else roomInfo.textContent = result?.error || "Could not create a room.";
    });
  });

  joinBtn?.addEventListener("click", () => {
    const code = codeInput.value.trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(code)) {
      roomInfo.textContent = "Enter a 4-character room code.";
      return;
    }
    socket.timeout(5000).emit("room:join", code, (error, result) => {
      if (error) return roomInfo.textContent = "Server did not respond. Try again.";
      if (result?.ok) showRoom(result);
      else roomInfo.textContent = result?.error || "Could not join this room.";
    });
  });

  leaveBtn?.addEventListener("click", () => {
    socket.emit("room:leave");
    activeRoom = null;
    roomInfo.textContent = "You left the room.";
    leaveBtn.hidden = true;
  });
})();

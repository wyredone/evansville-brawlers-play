/* Included in the Godot web export by tools/prepare_web_publish.py. */
(function () {
  const CHANNEL = "evansville-brawlers-multiplayer";
  const VERSION = 1;
  const MAX_PACKET_BYTES = 65536;
  let parentOrigin = "";
  let config = null;
  let godotCallback = null;
  const pendingPackets = [];

  function validPacket(packet) {
    if (!packet || typeof packet !== "object" || Array.isArray(packet)) return false;
    if (packet.type !== "evv-game" || packet.version !== VERSION) return false;
    if (!["input", "snapshot", "event"].includes(packet.kind)) return false;
    if (!Number.isSafeInteger(packet.sequence) || packet.sequence < 0) return false;
    if (!packet.data || typeof packet.data !== "object" || Array.isArray(packet.data)) return false;
    try {
      return new TextEncoder().encode(JSON.stringify(packet)).byteLength <= MAX_PACKET_BYTES;
    } catch (_) {
      return false;
    }
  }

  function deliver(value) {
    if (godotCallback) godotCallback(JSON.stringify(value));
  }

  function deliverPacket(packet) {
    if (!godotCallback) {
      if (pendingPackets.length < 64) pendingPackets.push(packet);
      return;
    }
    deliver(packet);
  }

  function postReady() {
    if (config && godotCallback) window.parent.postMessage({ channel: CHANNEL, type: "ready" }, parentOrigin);
  }

  window.addEventListener("message", function (event) {
    if (event.source !== window.parent || !event.data || event.data.channel !== CHANNEL) return;
    const message = event.data;
    if (message.type === "init") {
      if (message.version !== VERSION || !["host", "guest"].includes(message.role)) return;
      if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$/.test(message.roomCode)) return;
      if (parentOrigin && event.origin !== parentOrigin) return;
      parentOrigin = event.origin;
      config = { role: message.role, roomCode: message.roomCode };
      postReady();
      return;
    }
    if (!parentOrigin || event.origin !== parentOrigin) return;
    if (message.type === "packet" && validPacket(message.packet)) deliverPacket(message.packet);
    if (message.type === "peer-closed") deliver({ control: "peer-closed" });
  });

  window.evvBrawlBridge = {
    registerGodot: function (callback) {
      godotCallback = callback;
      while (pendingPackets.length > 0) deliverPacket(pendingPackets.shift());
      postReady();
      return config ? JSON.stringify(config) : "";
    },
    getSession: function () {
      return config ? JSON.stringify(config) : "";
    },
    sendPacket: function (packet) {
      if (!config || !parentOrigin || !validPacket(packet)) return false;
      window.parent.postMessage({ channel: CHANNEL, type: "packet", packet: packet }, parentOrigin);
      return true;
    },
    unregisterGodot: function () {
      godotCallback = null;
    },
  };
}());

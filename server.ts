import dotenv from 'dotenv';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

// Audio TTS requires v1beta (SDK 3.0+ defaults to v1).
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
const MAX_VOICE_CACHE = 180;
const voiceCache = new Map<string, { audioBase64: string; mimeType: string }>();
const inFlightVoices = new Map<string, Promise<{ audioBase64: string; mimeType: string }>>();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

interface ConnectedPlayer {
  id: string;
  name: string;
  roomId: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  speed: number;
  inVehicleId: string | null;
  vehicleColor?: string;
  appearance: Record<string, unknown>;
  netWorth: number;
  isMoving: boolean;
  ws: WebSocket;
}

interface RoomState {
  id: string;
  name: string;
  players: Map<string, ConnectedPlayer>;
}

const rooms = new Map<string, RoomState>();

// Pre-seed named South African public servers so players always see active lobbies
const PRESET_ROOMS: Array<{ id: string; name: string }> = [
  { id: 'mzansi-central', name: 'Mzansi Central' },
  { id: 'jozi-hustle', name: 'Jozi Hustle' },
  { id: 'cape-coast', name: 'Cape Coast Cruisers' },
];

for (const preset of PRESET_ROOMS) {
  rooms.set(preset.id, {
    id: preset.id,
    name: preset.name,
    players: new Map(),
  });
}

function getOrCreateRoom(roomId: string, customName?: string): RoomState {
  const normalized = roomId.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '').slice(0, 32) || 'mzansi-central';
  let room = rooms.get(normalized);
  if (!room) {
    room = {
      id: normalized,
      name: customName || `Friend Room (${normalized.toUpperCase()})`,
      players: new Map(),
    };
    rooms.set(normalized, room);
  }
  return room;
}

function serializePlayer(p: ConnectedPlayer) {
  return {
    id: p.id,
    name: p.name,
    x: p.x,
    y: p.y,
    z: p.z,
    rotY: p.rotY,
    speed: p.speed,
    inVehicleId: p.inVehicleId,
    vehicleColor: p.vehicleColor,
    appearance: p.appearance,
    netWorth: p.netWorth,
    isMoving: p.isMoving,
  };
}

function broadcastToRoom(room: RoomState, payload: unknown, excludeId?: string) {
  const encoded = JSON.stringify(payload);
  for (const player of room.players.values()) {
    if (excludeId && player.id === excludeId) continue;
    if (player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(encoded);
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: '2k-lifestyle-multiplayer' });
  });

  app.get('/api/rooms', (_req, res) => {
    const list = Array.from(rooms.values()).map((r) => ({
      id: r.id,
      name: r.name,
      playerCount: r.players.size,
      maxPlayers: 24,
    }));
    res.json({ rooms: list });
  });

  app.post('/api/npc-voice', async (req, res) => {
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const rawVoice = typeof req.body?.voice === 'string' ? req.body.voice.trim() : 'Puck';
      const rawStyle = typeof req.body?.style === 'string' ? req.body.style.trim() : '';

      if (!rawText || rawText.length > 220) {
        res.status(400).json({ error: 'Dialogue text must be between 1 and 220 characters.' });
        return;
      }
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'Voice acting requires a Gemini API key in Settings > Secrets.',
        });
        return;
      }

      const voice = ALLOWED_VOICES.has(rawVoice) ? rawVoice : 'Puck';
      const style = rawStyle.slice(0, 180) || 'Natural South African voice speaking warmly';
      const cacheKey = `${voice}|${style}|${rawText}`;

      const cached = voiceCache.get(cacheKey);
      if (cached) {
        voiceCache.delete(cacheKey);
        voiceCache.set(cacheKey, cached);
        res.json({ ...cached, cached: true });
        return;
      }

      let pending = inFlightVoices.get(cacheKey);
      if (!pending) {
        pending = (async () => {
          const interaction = await audioAi.interactions.create({
            model: 'gemini-3.8-flash-lite-tts',
            input: [
              {
                type: 'text',
                text: rawText,
                annotations: [
                  {
                    type: 'speech_metadata',
                    style,
                  },
                ],
              },
            ],
            response_format: { type: 'audio' },
            generation_config: {
              speech_config: [
                {
                  language: 'en-US',
                  voice,
                },
              ],
            },
            store: false,
          });

          const audio = interaction.output_audio;
          if (!audio?.data) {
            throw new Error('No audio returned by voice model.');
          }
          const entry = {
            audioBase64: audio.data,
            mimeType: audio.mime_type || 'audio/wav',
          };
          voiceCache.set(cacheKey, entry);
          if (voiceCache.size > MAX_VOICE_CACHE) {
            const oldestKey = voiceCache.keys().next().value;
            if (oldestKey) voiceCache.delete(oldestKey);
          }
          return entry;
        })().finally(() => {
          inFlightVoices.delete(cacheKey);
        });
        inFlightVoices.set(cacheKey, pending);
      }

      const result = await pending;
      res.json({ ...result, cached: false });
    } catch (err) {
      const status =
        typeof (err as { status?: number })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      const msg = err instanceof Error ? err.message : 'Failed to generate NPC voice.';
      if (status === 400 || status === 403) {
        res.status(status).json({
          error: 'Voice API key invalid or unauthorized. Please check Settings > Secrets.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error: 'Voice rate limit reached. Try again in a moment.',
        });
        return;
      }
      console.error('NPC voice TTS error:', msg);
      res.status(502).json({ error: 'Voice acting temporarily unavailable.' });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    try {
      const pathname = new URL(req.url || '/', 'http://localhost').pathname;
      if (pathname === '/ws') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    let currentPlayer: ConnectedPlayer | null = null;

    const leaveCurrentRoom = () => {
      if (!currentPlayer) return;
      const room = rooms.get(currentPlayer.roomId);
      if (room) {
        room.players.delete(currentPlayer.id);
        broadcastToRoom(room, {
          type: 'player:left',
          playerId: currentPlayer.id,
          name: currentPlayer.name,
        });
        broadcastToRoom(room, {
          type: 'chat:message',
          message: {
            id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            senderId: 'system',
            senderName: '2K LIFESTYLE',
            text: `${currentPlayer.name} left the session.`,
            timestamp: Date.now(),
            isSystem: true,
          },
        });

        // Clean up empty custom rooms (keep preset rooms)
        const isPreset = PRESET_ROOMS.some((p) => p.id === room.id);
        if (!isPreset && room.players.size === 0) {
          rooms.delete(room.id);
        }
      }
      currentPlayer = null;
    };

    ws.on('message', (raw) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(data.type || '');

      if (type === 'room:join') {
        leaveCurrentRoom();
        const roomId = String(data.roomId || 'mzansi-central');
        const room = getOrCreateRoom(roomId);
        const playerId = String(data.playerId || `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
        const playerName = String(data.name || 'Mzansi_Player').slice(0, 22);

        currentPlayer = {
          id: playerId,
          name: playerName,
          roomId: room.id,
          x: Number(data.x ?? -105),
          y: Number(data.y ?? 0),
          z: Number(data.z ?? 108),
          rotY: Number(data.rotY ?? 0),
          speed: 0,
          inVehicleId: data.inVehicleId ? String(data.inVehicleId) : null,
          vehicleColor: data.vehicleColor ? String(data.vehicleColor) : undefined,
          appearance: (data.appearance as Record<string, unknown>) || {},
          netWorth: Number(data.netWorth ?? 40000),
          isMoving: false,
          ws,
        };

        room.players.set(currentPlayer.id, currentPlayer);

        // Send initial room snapshot to joining player
        const existingPlayers = Array.from(room.players.values())
          .filter((p) => p.id !== currentPlayer!.id)
          .map(serializePlayer);

        ws.send(
          JSON.stringify({
            type: 'room:init',
            roomId: room.id,
            roomName: room.name,
            selfId: currentPlayer.id,
            players: existingPlayers,
          })
        );

        // Notify existing players
        broadcastToRoom(
          room,
          {
            type: 'player:joined',
            player: serializePlayer(currentPlayer),
          },
          currentPlayer.id
        );

        broadcastToRoom(room, {
          type: 'chat:message',
          message: {
            id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            senderId: 'system',
            senderName: '2K LIFESTYLE',
            text: `${currentPlayer.name} pulled up in ${room.name}.`,
            timestamp: Date.now(),
            isSystem: true,
          },
        });
        return;
      }

      if (!currentPlayer) return;
      const room = rooms.get(currentPlayer.roomId);
      if (!room) return;

      if (type === 'player:move') {
        currentPlayer.x = Number(data.x ?? currentPlayer.x);
        currentPlayer.y = Number(data.y ?? currentPlayer.y);
        currentPlayer.z = Number(data.z ?? currentPlayer.z);
        currentPlayer.rotY = Number(data.rotY ?? currentPlayer.rotY);
        currentPlayer.speed = Number(data.speed ?? 0);
        currentPlayer.inVehicleId = data.inVehicleId ? String(data.inVehicleId) : null;
        currentPlayer.vehicleColor = data.vehicleColor ? String(data.vehicleColor) : undefined;
        currentPlayer.isMoving = Boolean(data.isMoving);

        broadcastToRoom(
          room,
          {
            type: 'player:state',
            player: serializePlayer(currentPlayer),
          },
          currentPlayer.id
        );
        return;
      }

      if (type === 'player:customize') {
        if (data.appearance && typeof data.appearance === 'object') {
          currentPlayer.appearance = data.appearance as Record<string, unknown>;
        }
        if (typeof data.netWorth === 'number') {
          currentPlayer.netWorth = data.netWorth;
        }
        if (typeof data.name === 'string' && data.name.trim()) {
          currentPlayer.name = data.name.trim().slice(0, 22);
        }
        broadcastToRoom(
          room,
          {
            type: 'player:state',
            player: serializePlayer(currentPlayer),
          },
          currentPlayer.id
        );
        return;
      }

      if (type === 'horn:honk') {
        broadcastToRoom(
          room,
          {
            type: 'horn:honked',
            playerId: currentPlayer.id,
            x: currentPlayer.x,
            z: currentPlayer.z,
          },
          currentPlayer.id
        );
        return;
      }

      if (type === 'chat:send') {
        const text = String(data.text || '').trim().slice(0, 200);
        if (!text) return;
        broadcastToRoom(room, {
          type: 'chat:message',
          message: {
            id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            senderId: currentPlayer.id,
            senderName: currentPlayer.name,
            text,
            timestamp: Date.now(),
          },
        });
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom();
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        allowedHosts: true,
        ws: {
          server,
          path: '/__vite_hmr',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`2K LIFESTYLE server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

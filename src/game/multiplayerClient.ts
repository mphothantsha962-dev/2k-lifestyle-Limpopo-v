import { ChatMessage, PlayerAppearance, RemotePlayerState } from './types';

export interface MultiplayerEvents {
  onStatusChange: (connected: boolean, roomName?: string) => void;
  onInitPlayers: (players: RemotePlayerState[], selfId: string, roomId: string, roomName: string) => void;
  onPlayerJoined: (player: RemotePlayerState) => void;
  onPlayerState: (player: RemotePlayerState) => void;
  onPlayerLeft: (playerId: string) => void;
  onChatMessage: (message: ChatMessage) => void;
  onHornHonked: (playerId: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private events: MultiplayerEvents;
  private shouldReconnect = false;
  private reconnectTimer: number | null = null;
  private lastJoinPayload: Record<string, unknown> | null = null;

  constructor(events: MultiplayerEvents) {
    this.events = events;
  }

  public connectAndJoin(payload: {
    roomId: string;
    playerId: string;
    name: string;
    x: number;
    y: number;
    z: number;
    rotY: number;
    inVehicleId: string | null;
    vehicleColor?: string;
    appearance: PlayerAppearance;
    netWorth: number;
  }) {
    this.shouldReconnect = true;
    this.lastJoinPayload = { type: 'room:join', ...payload };
    this.openSocket();
  }

  private openSocket() {
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    const socket = new WebSocket(wsUrl);
    this.ws = socket;

    socket.onopen = () => {
      if (this.lastJoinPayload && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(this.lastJoinPayload));
      }
    };

    socket.onmessage = (evt) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(String(evt.data)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(data.type || '');
      if (type === 'room:init') {
        this.events.onStatusChange(true, String(data.roomName || data.roomId || 'Online'));
        this.events.onInitPlayers(
          (data.players as RemotePlayerState[]) || [],
          String(data.selfId || ''),
          String(data.roomId || ''),
          String(data.roomName || '')
        );
      } else if (type === 'player:joined') {
        this.events.onPlayerJoined(data.player as RemotePlayerState);
      } else if (type === 'player:state') {
        this.events.onPlayerState(data.player as RemotePlayerState);
      } else if (type === 'player:left') {
        this.events.onPlayerLeft(String(data.playerId || ''));
      } else if (type === 'chat:message') {
        this.events.onChatMessage(data.message as ChatMessage);
      } else if (type === 'horn:honked') {
        this.events.onHornHonked(String(data.playerId || ''));
      }
    };

    socket.onclose = () => {
      this.events.onStatusChange(false);
      if (this.shouldReconnect) {
        this.reconnectTimer = window.setTimeout(() => this.openSocket(), 2500);
      }
    };

    socket.onerror = () => {
      socket.close();
    };
  }

  public sendMove(payload: {
    x: number;
    y: number;
    z: number;
    rotY: number;
    speed: number;
    inVehicleId: string | null;
    vehicleColor?: string;
    isMoving: boolean;
  }) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'player:move', ...payload }));
    }
  }

  public sendCustomize(appearance: PlayerAppearance, netWorth: number, name: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'player:customize', appearance, netWorth, name }));
    }
  }

  public sendHorn() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'horn:honk' }));
    }
  }

  public sendChat(text: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'chat:send', text }));
    }
  }

  public disconnect() {
    this.shouldReconnect = false;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.events.onStatusChange(false);
  }
}

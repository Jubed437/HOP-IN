import json
from typing import Dict, List
from fastapi import WebSocket, WebSocketDisconnect

class ConnectionManager:
    """Manages active WebSockets for real-time ride tracking, driver radar, and chat."""
    def __init__(self):
        # Maps ride_id -> list of active passenger/driver websockets
        self.ride_channels: Dict[str, List[WebSocket]] = {}
        # Maps driver_id -> active mobile/web sessions
        self.driver_radar: Dict[str, List[WebSocket]] = {}
        self.carpool_booking_channels: Dict[str, List[WebSocket]] = {}
        self.carpool_driver_channels: Dict[str, List[WebSocket]] = {}

    async def connect_ride(self, ride_id: str, websocket: WebSocket):
        await websocket.accept(subprotocol="gohop-auth")
        if ride_id not in self.ride_channels:
            self.ride_channels[ride_id] = []
        self.ride_channels[ride_id].append(websocket)

    def disconnect_ride(self, ride_id: str, websocket: WebSocket):
        if ride_id in self.ride_channels:
            if websocket in self.ride_channels[ride_id]:
                self.ride_channels[ride_id].remove(websocket)
            if not self.ride_channels[ride_id]:
                del self.ride_channels[ride_id]

    async def broadcast_ride_update(self, ride_id: str, payload: dict):
        for connection in list(self.ride_channels.get(ride_id, [])):
            try:
                await connection.send_text(json.dumps(payload))
            except (RuntimeError, WebSocketDisconnect):
                self.disconnect_ride(ride_id, connection)

    async def connect_radar(self, driver_id: str, websocket: WebSocket):
        await websocket.accept(subprotocol="gohop-auth")
        self.driver_radar.setdefault(driver_id, []).append(websocket)

    def disconnect_radar(self, driver_id: str, websocket: WebSocket):
        connections = self.driver_radar.get(driver_id)
        if connections and websocket in connections:
            connections.remove(websocket)
            if not connections:
                del self.driver_radar[driver_id]

    async def notify_driver_new_request(self, driver_id: str, request_payload: dict):
        for connection in list(self.driver_radar.get(driver_id, [])):
            try:
                await connection.send_text(json.dumps(request_payload))
            except (RuntimeError, WebSocketDisconnect):
                self.disconnect_radar(driver_id, connection)

    async def broadcast_driver_radar(self, payload: dict):
        for driver_id, connections in list(self.driver_radar.items()):
            for connection in list(connections):
                try:
                    await connection.send_text(json.dumps(payload))
                except (RuntimeError, WebSocketDisconnect):
                    self.disconnect_radar(driver_id, connection)

    async def connect_carpool_booking(self, booking_id: str, websocket: WebSocket):
        await websocket.accept(subprotocol="gohop-auth")
        self.carpool_booking_channels.setdefault(booking_id, []).append(websocket)

    def disconnect_carpool_booking(self, booking_id: str, websocket: WebSocket):
        connections = self.carpool_booking_channels.get(booking_id)
        if connections and websocket in connections:
            connections.remove(websocket)
            if not connections:
                del self.carpool_booking_channels[booking_id]

    async def broadcast_carpool_booking(self, booking_id: str, payload: dict):
        for connection in list(self.carpool_booking_channels.get(booking_id, [])):
            try:
                await connection.send_text(json.dumps(payload))
            except (RuntimeError, WebSocketDisconnect):
                self.disconnect_carpool_booking(booking_id, connection)

    async def connect_carpool_driver(self, driver_id: str, websocket: WebSocket):
        await websocket.accept(subprotocol="gohop-auth")
        self.carpool_driver_channels.setdefault(driver_id, []).append(websocket)

    def disconnect_carpool_driver(self, driver_id: str, websocket: WebSocket):
        connections = self.carpool_driver_channels.get(driver_id)
        if connections and websocket in connections:
            connections.remove(websocket)
            if not connections:
                del self.carpool_driver_channels[driver_id]

    async def notify_carpool_driver(self, driver_id: str, payload: dict):
        for connection in list(self.carpool_driver_channels.get(driver_id, [])):
            try:
                await connection.send_text(json.dumps(payload))
            except (RuntimeError, WebSocketDisconnect):
                self.disconnect_carpool_driver(driver_id, connection)

manager = ConnectionManager()

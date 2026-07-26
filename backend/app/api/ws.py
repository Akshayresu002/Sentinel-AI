import asyncio
import logging
from typing import List
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
import redis.asyncio as aioredis

from app.core.config import settings
from app.core.security import decode_access_token

router = APIRouter(prefix="/ws", tags=["WebSockets"])
logger = logging.getLogger("sentinel_ai")


class ConnectionManager:
    """
    Manages active WebSocket connections.
    """
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(f"New WebSocket client connected. Active: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
            logger.info(f"WebSocket client disconnected. Active: {len(self.active_connections)}")

    async def broadcast(self, message: str):
        for connection in self.active_connections:
            try:
                await connection.send_text(message)
            except Exception as e:
                # Handle stale connections
                pass


manager = ConnectionManager()
_pubsub_task = None


async def redis_pubsub_listener():
    """
    Listen to Redis Pub/Sub channels and broadcast messages to all connected WebSockets.
    """
    logger.info("Initializing WebSocket Redis Pub/Sub listener...")
    redis_client = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
    pubsub = redis_client.pubsub()
    
    # Subscribe to log and incident events
    await pubsub.subscribe("sentinel:logs", "sentinel:incidents")

    try:
        while True:
            # Check for messages (non-blocking sleep is handled internally)
            message = await pubsub.get_message(ignore_subscribe_messages=True, timeout=1.0)
            if message:
                channel = message.get("channel")
                data = message.get("data")
                
                # Format payload for the frontend
                ws_payload = json.dumps({
                    "event": channel.replace("sentinel:", ""),
                    "data": json.loads(data)
                })
                
                # Broadcast to all clients
                await manager.broadcast(ws_payload)
                
            await asyncio.sleep(0.01)
            
    except asyncio.CancelledError:
        pass
    except Exception as e:
        logger.error(f"WebSocket Pub/Sub listener error: {e}")
    finally:
        await pubsub.unsubscribe()
        await redis_client.aclose()
        logger.info("WebSocket Redis Pub/Sub listener stopped.")


# We need to import json for the listener
import json


def start_ws_listener():
    """
    Start the background Redis Pub/Sub WS listener task.
    """
    global _pubsub_task
    if _pubsub_task is None:
        _pubsub_task = asyncio.create_task(redis_pubsub_listener())


def stop_ws_listener():
    """
    Stop the background Redis Pub/Sub WS listener task.
    """
    global _pubsub_task
    if _pubsub_task:
        _pubsub_task.cancel()
        _pubsub_task = None


@router.websocket("")
async def websocket_endpoint(
    websocket: WebSocket,
    token: str = Query(None)
):
    """
    WebSocket endpoint for real-time security events (Logs and Incidents).
    """
    # 1. Authenticate WebSocket connection
    if not token:
        await websocket.close(code=4001, reason="Authentication token missing")
        return
        
    user_id = decode_access_token(token)
    if not user_id:
        await websocket.close(code=4002, reason="Invalid authentication token")
        return

    # 2. Accept and manage connection
    await manager.connect(websocket)
    
    try:
        # Keep connection open and handle incoming ping/pong or client messages
        while True:
            data = await websocket.receive_text()
            # Simple echo / heartbeats
            await websocket.send_text(json.dumps({"event": "pong"}))
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        logger.error(f"WebSocket connection error: {e}")
        manager.disconnect(websocket)

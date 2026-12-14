# ARCHIPELAGO Online Multiplayer — implementation plan

The game now supports local hot-seat multiplayer (2–4 human-controlled nations on one device).

Remote rooms require a persistent WebSocket service. The static HTML game needs authoritative turn ownership, reconnect handling, room lifecycle, snapshot validation, and server deployment implemented together.

## Required protocol
- Host creates a room; server returns a short room code and seat token.
- Guests join using room code; room supports 2–4 seats and a lobby readiness state.
- Host starts after seats are filled/ready; server broadcasts a validated initial game snapshot.
- Each turn belongs to exactly one seat. Server rejects updates from non-active seats.
- Peers receive versioned snapshots and reconnect from the latest snapshot.
- Room codes are random and expire after inactivity. Seat tokens are unguessable.
- Server validates payload size, game identity, turn index, and sequence number. Never trust client-supplied room owner or seat identity.

## Hosting
Use an isolated Node.js WebSocket service. Do not reuse the production Dori Supabase database. A free ephemeral service is suitable only for closed beta: process restarts erase in-memory rooms and idle services may sleep. Production requires persistent room storage, rate limiting, abuse controls, and reconnect tests.

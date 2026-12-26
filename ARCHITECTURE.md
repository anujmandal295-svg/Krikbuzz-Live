# Architecture and walkthrough notes

## System overview

```text
Browser (mobile-first)
  ├─ REST: auth, match history, predictions, leaderboard, chat, Ask the match
  └─ WebSocket /ws: ordered ball events + commentary + chat events
                  │
             Express API + ws hub
                  │
        MongoDB (users, matches, balls, predictions, chat)
                  ▲
          Demo simulator (2.5s)
                  │
        Async commentary / moderation / Q&A
                  │
          Optional OpenRouter LLM
```

## Data ownership

- `User`: hashed password, role and profile.
- `Match`: demo match state, current innings/over/legal-ball count and next sequence.
- `Ball`: immutable delivery facts with unique `(matchId, seq)` index. Commentary may be filled asynchronously after delivery persistence.
- `Prediction`: unique `(matchId, userId, innings, over)` index prevents duplicate picks.
- `Chat`: persisted moderated fan messages.

## Live delivery and reconnect correctness

1. Simulator constructs a delivery and assigns the match's next sequence.
2. Delivery is persisted before any network event is emitted.
3. WebSocket clients subscribed to that match receive `{type:"ball",seq,ball}`.
4. On reconnect, client supplies its last processed sequence. The hub subscribes/buffers first, then queries and sends all persisted rows above that sequence in ascending order.
5. Buffered live events are flushed only if newer than the replay watermark. Client sequence de-duplication is a second safety net.
6. AI commentary is generated asynchronously and sent as a separate event. A slow or failed LLM cannot block the ball event.

For multi-process deployment, the in-process socket set is not shared. Add Redis Pub/Sub or Redis Streams. Persist once, publish `{matchId,seq}` and let every gateway fan out to its local sockets. Streams are preferable when replay/consumer recovery guarantees are required.

## Score calculation

Total runs = sum of batter runs + extras. Wickets = count of wicket deliveries. Legal balls = count where `isLegal` is true. Overs = `floor(legalBalls / 6)` plus `legalBalls % 6`; run rate = total runs / (legalBalls / 6). Wide/no-ball deliveries do not increment the legal-ball count.

## Prediction lifecycle

The client can predict only `match.currentOver + 1` while `currentBall === 0`. A unique database index enforces one entry per fan, innings and over even if two requests race. At the sixth legal ball, the simulator sums that over's runs and scores predictions: exact bucket 10; adjacent bucket 3; otherwise 0.

## AI guardrails

- Commentary prompt contains only the current delivery fields. The deterministic fallback is used when no provider key is configured or the provider fails.
- Q&A does not ask an LLM to invent match statistics. It computes supported answers directly from MongoDB ball records. Unknown question types return an explicit supported-topics response.
- Chat moderation applies a fast deterministic severe-abuse filter first. Optional LLM classification adds a second check; provider outage does not silently bypass the deterministic filter.

## What breaks first at 100,000 fans?

A single Node process's memory/socket capacity and single-instance broadcast fan-out become bottlenecks; MongoDB read/write contention and per-message AI cost also rise. Use multiple stateless API/WebSocket instances, Redis Streams/PubSub, shared rate limits, indexes, cached score snapshots, CDN for static assets, a background AI queue, connection admission control and load tests. Avoid one LLM call per fan; commentary is generated once per ball and broadcast to all fans.

## Honest scope

This repository provides the required single-instance functional architecture. Redis multi-instance scaling, push notifications, PWA offline caching and voice input are documented extension points rather than falsely claimed as completed features.

## PWA bonus

The manifest and service worker cache the static app shell. Match API and WebSocket requests are network-only. This supports reopening the interface offline, but live updates naturally pause until connectivity returns.

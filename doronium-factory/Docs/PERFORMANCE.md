# Performance

## Current safeguards
The simulation uses a 0.1-second fixed step. Existing work includes adaptive rendering quality, reduced shadow cost, indexed building lookups, bounded visual cargo models, and Playwright smoke/performance scenarios. See the project audit for implementation evidence.

## Targets and evidence
60 FPS on PC and 60/30 FPS on mobile are goals, not measured release guarantees. CI's 36,000 virtual ticks exercise simulation progress but are not a 60-minute wall-clock soak. Mobile browser emulation is not a physical device measurement.

Before release, capture frame-time, memory, thermal, and long-session results on named supported devices and on a representative large factory save.

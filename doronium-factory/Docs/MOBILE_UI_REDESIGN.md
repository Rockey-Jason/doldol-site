# Doronium Factory — Mobile HUD and mission panel pass

- Branch: \`ui/doronium-mobile-hud-mission-layout\`
- Scope: phone-sized and touch-first browser layouts only.
- Implementation: additive \`mobile-ux.css\`, loaded after the existing game stylesheets.

## Mobile interaction layout

- Consolidates the menu, selected tool, plot expansion, information and settings controls into a single top toolbar with independent touch targets.
- Keeps secondary resource, clock, coordinate, camera and target information hidden while playing; the existing information toggle reveals a compact secondary HUD.
- Separates movement controls and contextual interaction controls into lower-left and lower-right zones.
- Keeps the active objective and Doronium startup guide near the top edge instead of over the player's movement/action area.
- Uses a compact bottom-sheet menu that ends above the on-screen movement and action controls.
- Preserves the seven existing navigation panels and their IDs.

## Mission panel

- Keeps the Orbit message compact.
- Uses a horizontally scrollable chapter strip.
- Places the active mission at the top of the list without changing mission data or order in storage.
- Gives the mission list its own vertical scrolling area; mission cards wrap long Korean text and remain within the panel width.

## Compatibility and verification

- No changes to game simulation, input handlers, item/recipe identifiers, save schema, local/cloud save keys or account data.
- Browser regression now measures touch-target separation, menu clearance above the movement pad, mission-card width, active-mission priority and mission-list scrolling.
- Automated CI and mobile browser results must be reviewed before merge.
- Playwright mobile emulation is not a substitute for physical Android/iOS device verification.

# Doronium Factory — Game Design

- Direction revision: 2026-12-23
- This document supersedes the previous survival-first core loop.

## Product pillars

1. **Industrial estate:** a bounded 8×8 factory plot grid, individually purchasable expansion and a designed service yard.
2. **Dori supply chain:** Dori provides fur; a separate meat-growing tree produces Dori Meat. Both are industrial ingredients, not food for the player.
3. **Factory automation:** manufacture Doronium through machines, power, conveyors, storage, packaging and harbor shipping.
4. **Industrial progression:** research, skills and campaign objectives unlock more capable production and culminate in Infinity Fusion.
5. **Readable operations:** machine state, bottlenecks, item quality, purity, reservations, logistics and delivery status must be inspectable.

## Core player loop

**Acquire supplier materials → enchant/combine → compress/refine → generate power → move materials → manufacture → store → package 1/2/3 → ship → research → purchase more plots → scale the factory → Infinity Fusion.**

## Estate rules

- Grid size: 8×8 plots.
- Initial ownership: central four plots.
- Expansion: one plot purchase per action, persisted in the industrial save state.
- Construction: one machine/building per available owned plot cell; no surface flatten/foundation prerequisite.
- Dori, the Dori-meat tree, the sales shop, mine entrance and harbor are separate outdoor service sites south of the perimeter wall.
- The outdoor apron is a bounded walkable service zone, not additional purchasable factory land; construction stays restricted to owned 8×8 parcels.
- Legacy saves relocate the five fixed service nodes while retaining producer state, meat-drop identities, quality/purity and saved drop positions relative to the moved tree.
- The mine remains a bounded industrial-material source, not a general survival progression loop.

## Dori resource rules

- Dori interaction yields Dori Fur with non-synthetic provenance.
- Meat tree interaction yields Dori Meat with non-synthetic provenance and a cooldown.
- Neither source consumes water.
- Dori Meat and Dori Fur are industrial materials only. There is no eat/drink action or survival-stat effect.

## Systems that remain

Recipe production, quality/purity/synthetic flags, stack identity and reservations, power allocation, conveyors, storage, fluids as industrial process materials, machine wear/maintenance, research, skills, three-tier packaging, shipment records and seven-stage Infinity Fusion remain part of the industrial simulation where the existing implementations support them.

## Systems retired from active play

Player health, hunger, thirst, eating, drinking, starvation/dehydration damage, open-wilderness survival, surface terrain flattening and foundation placement are not active gameplay systems. Old menu labels, buttons, build-preview states, tutorial text and mission prerequisites tied to those systems must not be reintroduced.

## Technical constraints

- The current Three.js/DOM/Node browser architecture remains the canonical product.
- The simulation is authoritative; rendering must not mutate inventory, rewards, machine production or saves.
- Save migration must retain compatible inventory/quality/reservation data and must not claim compatibility for unknown canonical Doronium IDs.
- Desktop and mobile browsers remain supported. Native builds and multiplayer are future work, not delivered functionality.

## 2026-12-24 — South-perimeter starter frontage
- Fresh estates begin with six contiguous owned plots along the south perimeter (grid x=1..6, z=7), not the center.
- The main gate is centered on that six-plot frontage; the default player spawn is immediately inside it.
- All other plots remain individually purchasable and physically enclosed by unlock walls.
- Legacy saves retain central ownership, buildings, player position and producer history. Existing central-start saves also receive a narrow two-plot access spine to the perimeter gate.

## 2026-12-24 — Daylight industrial visual system
- WebGL scene uses a bright daylight sky/fog model, neutral hemisphere fill, warm directional sunlight and a galvanized-steel, white-coat, industrial-blue, graphite and safety-yellow material palette.
- Added a six-plot concrete production floor with painted walkways, loading apron, safety bollards and perimeter-facing loading frontage.
- Added a portal-frame steel production hall with gable roof, skylight ribbons, ventilators, service lighting, four-color utility pipe rack, two detailed stainless process tanks and a pump skid.
- Added machine skids, adjustable feet, service control panels, indicator lamps, ventilation louvers and drive-motor detail to industrial machinery.
- Plugin-generated GLB assets are not included in this release: fal Hunyuan 3D submissions were rejected before generation because the connected account had exhausted its credits; no generation cost was incurred. Current models are native procedural Three.js geometry.

## 2026-12-24 — Interior-first opening view
- Fresh games spawn at the south-perimeter entrance facing inward toward the industrial hall.
- The first-person tool/forearm rig is smaller and lower in frame to keep the production environment visible.
- Saved player positions and legacy save orientations are preserved.

## 2026-12-24 — Imported industrial equipment assets
- Added a compact glTF 2.0 model pack with separate stainless process-tank, enclosed production-cell and carton-packaging conveyor families.
- The game loads two imported instances (one production cell and one packaging line) asynchronously. The existing detailed native stainless tanks remain in place, while imported production and packaging models use native Three.js fallback groups until loading succeeds.
- The locally authored GLB uses metallic/roughness PBR materials. It is not represented as generated by Runway, fal or Leonardo plugins.
- Plugin-generated 3D assets remain a separate pending enhancement because the connected Runway workspace currently has no mesh access and previous fal/Leonardo submissions were blocked before producing files.

## 돌이 나무 · 실물 돌이고기 생산과 수집

- 돌이 나무는 게임 시뮬레이션 시간으로 최초 45초 후 생산을 시작하고, 이후 60초마다 돌이고기 1개를 나무 주변 바닥에 생성한다.
- 나무 한 그루의 바닥 드롭은 최대 8개까지 쌓인다. 생산이 가득 찬 동안에는 무한 누적·백로그를 만들지 않고 다음 생산 시점을 다시 예약한다.
- 드롭은 고유 ID, 월드 좌표, 생성 시각, 품질, 순도를 포함해 나무의 저장 상태에 보존된다. 이전 저장 파일은 첫 로드 시 새 필드를 추가하며 기존 재고·설비·생산 이력을 덮어쓰지 않는다.
- 플레이어는 바닥의 3D 돌이고기 모델에 조준해 상호작용하거나, 돌이 나무 근처에서 드롭을 주워야 인벤토리에 들어간다. 나무 자체를 누르는 것만으로는 인벤토리에 지급되지 않는다.
- 전력을 공급받는 돌이고기 자동 수확기(doriFarm / catalog_dori_harvester)는 나무 주변에 실제 생성된 드롭을 출력 버퍼로 옮긴다. 출력 버퍼가 가득 차 있거나 전력이 부족하면 바닥 드롭을 제거하지 않는다.
- 바닥 생산량과 플레이어 수집량은 서로 다른 생산·수집 기록으로 집계한다. 이후 창고·제조·배송 시스템은 기존 아이템 스택, 품질·순도, 예약·소유권 기록을 그대로 사용한다.

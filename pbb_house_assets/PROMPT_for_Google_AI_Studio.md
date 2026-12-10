# PROMPT — paste this into Google AI Studio together with the attached images

You are building a realistic, first-person, walkable 3D recreation of the Pinoy Big Brother house for my game. I have attached:

1. `00_blueprint/floorplan_blueprint.jpg` — my 1:1 floor plan. This is the ONLY source of truth for room positions, wall lines, door positions and furniture layout. Follow it exactly. Do not invent, move or resize rooms.
2. `01_reference_frames/` — screenshots from a walkthrough video of the real house. Each folder name tells you which room it shows. Use these for colors, materials, lighting, furniture style and decorations.
3. `02_texture_swatches/` — close crops of walls, floors, ceilings, rugs and doors. File names follow `room__surface.jpg`. Use each one as the texture (or color/material reference) for that exact surface in that exact room.
4. `manifest.json` — lists every image and the blueprint room it belongs to.

## Build rules
- Engine: Three.js (WebGL), first-person controls (WASD + mouse look, pointer lock), collision with walls and furniture, mobile joystick fallback.
- Scale: 1 unit = 1 meter. Measure rooms from the blueprint grid (treat one small grid square as 0.5 m unless I say otherwise). Wall height 3.2 m, wall thickness 0.15 m. Ceiling everywhere is open black with exposed ducts and long white LED panel lights unless noted.
- Doors: put an opening (and an animated door that opens on approach) at every door arc drawn on the blueprint.
- Textures: load each swatch from `02_texture_swatches/` by its file name, set `wrapS/wrapT = RepeatWrapping`, and repeat it so it is not stretched (about 1 repeat per 1–2 m). If a swatch is too blurry or has perspective, use it as a color reference and generate a clean procedural texture with the same colors and pattern instead.
- Lighting: warm ambient light + many white rectangular ceiling panel lights (RectAreaLight or emissive planes) in common areas; cooler/green-tinted lighting in the External Den; dramatic colored stage lighting in the Confession Room. Enable soft shadows.
- Furniture: build simple low-poly models (boxes/cylinders with rounded edges) matching the blueprint symbols and the reference photos. Keep the counts shown on the blueprint (beds, chairs, stools).
- Performance: merge static geometry per room, reuse materials, keep it running at 60 fps in the browser.

## Room by room (match blueprint labels)

**ELEVATOR ENTRANCE** — refs `01_elevator_entrance_door`, `05_main_door_yellow_arch_inside`. Glass double sliding door with a large frosted Big Brother eye graphic in the middle. Inside, the door is framed by a curved mustard-yellow arch/soffit with recessed downlights, tall dark-wood panels with capiz-shell lattice (`elevator_entrance__capiz_lattice_side_panel`), potted indoor palms on both sides, wall sconces, wood floor. Two plants on the blueprint at this spot.

**LIVING AREA** — refs `02`, `03`, `06`, `09`, `10`. Floor: warm honey wood planks (`living_area__floor_wood_planks`). Ceiling: `living_area__ceiling_black_with_led_light_panels`. Big yellow L-shaped sectional sofa (`living_area__sofa_yellow_fabric`) with teal, green and white cushions and an orange throw; round wood coffee table; multicolor striped rug (`living_area__rug_multicolor_stripes`). Main feature wall: tan pegboard with a grid of dots (`living_area__wall_tan_pegboard_dots`) with the colorful Big Brother eye logo mounted on it. Other walls: royal-blue perforated panels (`living_area__wall_blue_pegboard_panel`) and wall-mounted TV screens. A second smaller seating corner has a navy-blue sofa with bright yellow/green pillows, lime-green tufted ottomans, and a white geometric patterned rug.

**DINING AREA** — refs `03`, `04`, `11`. Long wooden dining table (as on blueprint, angled) with green spindle-back chairs. Far wall has colorful product displays/glass-door drinks fridges and a curtained doorway leading out.

**KITCHEN** — refs `04`, `11`. White solid-surface counters and island, 4 dark green bar stools at the island, sink, appliances, open shelving. Same wood floor.

**BATH ROOMS (Bath 1, Bath 2)** — not shown in the video: make them clean and modern (white tiles, glass shower, sink, toilet) in the same color style as the house.

**LAUNDRY** — refs `07_laundry_entry`, `08_laundry`. Gray-green textured concrete walls (`laundry__wall_gray_concrete`), white front-load washer and dryer, long white counter, small potted plant, framed tropical art.

**GYM AREA** — part of the open living space near the elevator: treadmill, bench, weights rack as on the blueprint, same wood floor.

**EXTERNAL DEN + SAUNA** — refs `12`, `13`, `14`. Floor: artificial grass (`external_den__floor_artificial_grass`). Walls: tropical mural with palm trees and a nipa hut (`external_den__wall_mural_palm_trees_nipa_hut`). White metal wire lounge chairs, outdoor sofa, round side tables, spot lights on the black ceiling with a slight green glow. Sauna in the corner: wooden room with a glass/wood-slat door.

**CORRIDOR** (long hallway beside the bedrooms leading to Storage, Confession Room and Activity Area) — ref `15_bedroom_corridor_mural`. Walls painted with a bright beach/tropical mural (`corridor__wall_mural_beach_tropical`), blue arched openings, wood floor, white LED ceiling strips. Blue doors with small colorful room signs.

**GIRLS' BEDROOM** — ref `16_girls_bedroom`. Gray wood-look floor (`girls_bedroom__floor_gray_wood`). Single beds in rows (count from blueprint) with white duvets and magenta/hot-pink runners, pink upholstered bases. Purple accent walls, yellow and lilac curtains, orange armchairs, a full mirror wall framed with vanity bulb lights (`girls_bedroom__wall_mirror_with_bulb_lights`).

**BOYS' BEDROOM** — refs `17_boys_bedroom_door`, `18_boys_bedroom`. Same layout style but with dark teal/navy upholstered beds, white duvets with teal runners, blue curtains with a scalloped valance, mirror wall, and a full-length mirror with green neon-lit frame. Entry is a royal-blue door.

**STORAGE ROOM** — ref `19_storage_room`. Pale pink walls (`storage_room__wall_pink`), royal-blue door (`storage_room__blue_door`), dark gray metal lockers/cabinets, white drawer unit, a gray roller shutter, green-and-white striped rug (`storage_room__rug_green_white_stripes`).

**ACTIVITY AREA** — ref `20_activity_area`. Large empty hall. Walls: lime green on top, burnt-orange lower band (`activity_area__wall_lime_green_over_orange`). Light gray-white floor (`activity_area__floor_white_gray`). Brown wooden double door (`activity_area__wooden_door`), a red/green "PILIPINAS" sign on the wall, white LED panel ceiling.

**CONFESSION ROOM** — refs `21_confession_room`, `22_big_brother_eye_logo`. Dark room, walls of woven rattan/bamboo panels (`confession_room__wall_woven_rattan_panels`) lit from behind, a large glowing Big Brother eye logo (blue and red halves, golden sun center) on the back wall, a yellow upholstered couch with round pastel pillows and flower-shaped cushions, a woven pouf, a ceramic vase, mic stand. Blue and purple stage lights.

## Output
Give me the full working code in a single project (index.html + main.js or one file), loading textures from a `textures/` folder using the exact file names above. Add a small on-screen label showing the current room name as I walk in. Ask me if any room size on the blueprint is unclear instead of guessing.

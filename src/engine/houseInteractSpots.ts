import type { InteractSpot } from './types';

/**
 * Pure spatial registry of every interactable chair, sofa, bed, stool, bench,
 * lounger, toilet, shower, sink, washing machine, cooktop, fridge, mirror,
 * dumbbell rack, vanity, and storage unit across all 16 rooms of the PBB House.
 *
 * Tested via zero-allocation slab ray-AABB intersection so 100% of static
 * furniture meshes remain GPU-batched at 60 FPS with zero extra draw calls.
 */
export function buildHouseInteractSpots(): InteractSpot[] {
  const spots: InteractSpot[] = [];

  const addBox = (
    id: string,
    label: string,
    actionHint: string,
    kind: InteractSpot['kind'],
    cx: number,
    cy: number,
    cz: number,
    wx: number,
    wy: number,
    wz: number,
    extra: Pick<InteractSpot, 'pose' | 'applianceAction'>,
  ) => {
    spots.push({
      id,
      label,
      actionHint,
      kind,
      minX: cx - wx * 0.5,
      maxX: cx + wx * 0.5,
      minY: cy - wy * 0.5,
      maxY: cy + wy * 0.5,
      minZ: cz - wz * 0.5,
      maxZ: cz + wz * 0.5,
      ...extra,
    });
  };

  // =========================================================================
  // 1. LIVING AREA: Yellow L-Sofa (10 cushions), 2 Lime Ottomans, Coffee Table
  // =========================================================================
  for (let i = 0; i < 7; i++) {
    const sx = 2.0 + i * 1.07;
    addBox(
      `seat_living_sofa_n_${i}`,
      'Living Area Yellow Sofa',
      'Sit Down',
      'seat',
      sx,
      0.48,
      12.04,
      1.04,
      0.86,
      1.06,
      { pose: { x: sx, eyeY: 1.16, z: 12.16, yaw: Math.PI, pitch: -0.02 } },
    );
  }
  for (let i = 0; i < 3; i++) {
    const sz = 13.05 + i * 0.98;
    addBox(
      `seat_living_sofa_w_${i}`,
      'Living Area Yellow Sofa',
      'Sit Down',
      'seat',
      1.94,
      0.48,
      sz,
      1.06,
      0.86,
      0.96,
      { pose: { x: 2.08, eyeY: 1.16, z: sz, yaw: -Math.PI / 2, pitch: -0.02 } },
    );
  }
  [4.85, 6.25].forEach((ox, idx) => {
    addBox(
      `seat_living_ottoman_${idx}`,
      'Lime-Green Tufted Ottoman',
      'Sit Down',
      'seat',
      ox,
      0.24,
      16.95,
      1.2,
      0.48,
      0.86,
      { pose: { x: ox, eyeY: 1.12, z: 16.95, yaw: 0, pitch: -0.02 } },
    );
  });
  addBox(
    'app_living_coffee_table',
    'Living Room Coffee Table',
    'Inspect',
    'appliance',
    5.6,
    0.26,
    14.35,
    2.45,
    0.52,
    1.35,
    { applianceAction: 'coffee_table' },
  );

  // =========================================================================
  // 2. DINING AREA: 12 Emerald Spindle Chairs, Beverage Fridge, Snack Pantry
  // =========================================================================
  const dOriginX = -5.1;
  const dOriginZ = 16.2;
  const dCos = Math.cos(0.56);
  const dSin = Math.sin(0.56);
  const toDiningWorld = (lx: number, lz: number) => ({
    x: dOriginX + lx * dCos + lz * dSin,
    z: dOriginZ - lx * dSin + lz * dCos,
  });

  const diningLocalSeats: Array<{ lx: number; lz: number; name: string }> = [];
  for (let i = 0; i < 5; i++) {
    const cx = -1.55 + i * 0.77;
    diningLocalSeats.push({ lx: cx, lz: -0.82, name: `Dining Chair N${i + 1}` });
    diningLocalSeats.push({ lx: cx, lz: 0.82, name: `Dining Chair S${i + 1}` });
  }
  diningLocalSeats.push({ lx: -2.35, lz: 0, name: 'Head Dining Chair W' });
  diningLocalSeats.push({ lx: 2.35, lz: 0, name: 'Head Dining Chair E' });

  diningLocalSeats.forEach((seat, idx) => {
    const w = toDiningWorld(seat.lx, seat.lz);
    // Face directly toward dining table center
    const yaw = Math.atan2(-(dOriginX - w.x), -(dOriginZ - w.z));
    addBox(
      `seat_dining_${idx}`,
      seat.name,
      'Sit Down',
      'seat',
      w.x,
      0.46,
      w.z,
      0.58,
      0.92,
      0.58,
      { pose: { x: w.x, eyeY: 1.2, z: w.z, yaw, pitch: -0.06 } },
    );
  });

  addBox(
    'app_dining_fridge',
    'Beverage Display Fridge',
    'Grab Cold Drink',
    'appliance',
    -8.66,
    1.14,
    16.8,
    0.84,
    2.28,
    1.42,
    { applianceAction: 'fridge' },
  );
  addBox(
    'app_dining_pantry',
    'Housemates Snack Rack',
    'Check Supplies',
    'appliance',
    -8.74,
    0.96,
    18.25,
    0.72,
    1.92,
    1.3,
    { applianceAction: 'pantry' },
  );

  // =========================================================================
  // 3. KITCHEN: 4 Emerald Bar Stools, Induction Cooktop, Pantry Niches
  // =========================================================================
  for (let i = 0; i < 4; i++) {
    const sx = -5.85 + i * 0.92;
    addBox(
      `seat_kitchen_stool_${i}`,
      `Kitchen Bar Stool ${i + 1}`,
      'Sit Down',
      'seat',
      sx,
      0.48,
      12.48,
      0.52,
      0.94,
      0.52,
      { pose: { x: sx, eyeY: 1.32, z: 12.46, yaw: 0, pitch: -0.06 } },
    );
  }
  addBox(
    'app_kitchen_cooktop',
    'Induction Cooktop',
    'Toggle Burner',
    'appliance',
    -6.8,
    0.98,
    10.05,
    1.04,
    0.3,
    0.64,
    { applianceAction: 'cooktop' },
  );
  [-6.35, -3.95].forEach((ax, idx) => {
    addBox(
      `app_kitchen_niche_${idx}`,
      'Kitchen Pantry Niche',
      'Check Ingredients',
      'appliance',
      ax,
      1.78,
      9.92,
      1.75,
      1.35,
      0.34,
      { applianceAction: 'pantry' },
    );
  });

  // =========================================================================
  // 4. GYM & ROYAL-BLUE LOUNGE: Blue Sofa, Dumbbells, Hex Mirror
  // =========================================================================
  [13.55, 14.3, 15.05].forEach((sz, idx) => {
    addBox(
      `seat_gym_blue_sofa_${idx}`,
      'Royal-Blue Velvet Sofa',
      'Sit Down',
      'seat',
      14.55,
      0.45,
      sz,
      0.98,
      0.86,
      0.74,
      { pose: { x: 14.42, eyeY: 1.16, z: sz, yaw: Math.PI / 2, pitch: -0.02 } },
    );
  });
  addBox(
    'app_gym_dumbbells',
    'Dumbbell Rack',
    'Lift Weights',
    'appliance',
    16.0,
    0.58,
    16.5,
    0.58,
    1.16,
    1.62,
    { applianceAction: 'dumbbells' },
  );
  addBox(
    'app_gym_mirror',
    'Hexagonal Studio Mirror',
    'Check Reflection',
    'appliance',
    16.16,
    1.85,
    13.8,
    0.24,
    1.5,
    3.85,
    { applianceAction: 'mirror' },
  );

  // =========================================================================
  // 5. BATH ROOMS (BATH 1, BATH 2, ALCOVE) & LAUNDRY
  // =========================================================================
  addBox(
    'app_toilet_bath1',
    'Bath 1 Toilet',
    'Flush Toilet',
    'appliance',
    4.66,
    0.45,
    8.38,
    0.72,
    0.9,
    0.54,
    { applianceAction: 'toilet_bath1' },
  );
  addBox(
    'app_toilet_bath2',
    'Bath 2 Toilet',
    'Flush Toilet',
    'appliance',
    5.54,
    0.45,
    8.38,
    0.72,
    0.9,
    0.54,
    { applianceAction: 'toilet_bath2' },
  );
  addBox(
    'app_shower_bath1',
    'Bath 1 Rain Shower',
    'Toggle Shower',
    'appliance',
    2.12,
    1.25,
    8.88,
    1.26,
    2.3,
    1.26,
    { applianceAction: 'shower_bath1' },
  );
  addBox(
    'app_shower_bath2',
    'Bath 2 Rain Shower',
    'Toggle Shower',
    'appliance',
    8.08,
    1.25,
    8.88,
    1.26,
    2.3,
    1.26,
    { applianceAction: 'shower_bath2' },
  );
  addBox(
    'app_sink_bath1',
    'Bath 1 Vanity Sink',
    'Toggle Faucet',
    'appliance',
    3.68,
    0.85,
    9.24,
    1.2,
    0.85,
    0.62,
    { applianceAction: 'sink_bath1' },
  );
  addBox(
    'app_sink_bath2',
    'Bath 2 Vanity Sink',
    'Toggle Faucet',
    'appliance',
    6.52,
    0.85,
    9.24,
    1.2,
    0.85,
    0.62,
    { applianceAction: 'sink_bath2' },
  );
  [2.6, 4.8, 7.0].forEach((fx, idx) => {
    addBox(
      `app_corridor_sink_${idx}`,
      'Bath Hall Wash Basin',
      'Run Tap Water',
      'appliance',
      fx,
      0.95,
      4.44,
      0.95,
      0.65,
      0.66,
      { applianceAction: 'sink_corridor' },
    );
  });
  addBox(
    'app_alcove_mirror',
    'Bath Alcove Mirror',
    'Check Reflection',
    'appliance',
    5.1,
    1.82,
    7.48,
    2.16,
    1.24,
    0.22,
    { applianceAction: 'mirror' },
  );
  addBox(
    'app_laundry_washer',
    'Front-Load Washing Machine',
    'Start / Stop Cycle',
    'appliance',
    10.85,
    0.5,
    4.62,
    0.82,
    1.0,
    0.88,
    { applianceAction: 'washer' },
  );
  addBox(
    'app_laundry_cabinet',
    'Laundry Utility Cabinet',
    'Inspect Detergents',
    'appliance',
    9.75,
    0.95,
    4.55,
    0.8,
    1.88,
    0.76,
    { applianceAction: 'storage_supplies' },
  );

  // =========================================================================
  // 6. EXTERNAL DEN & INFRARED SAUNA: Sofas, Daybeds, Bench, Chairs, Benches
  // =========================================================================
  [-11.6, -10.4].forEach((px, idx) => {
    addBox(
      `seat_den_patio_sofa_${idx}`,
      'Patio Mint-Cushion Sofa',
      'Sit Down',
      'seat',
      px,
      0.48,
      4.82,
      1.18,
      0.86,
      0.92,
      { pose: { x: px, eyeY: 1.15, z: 4.94, yaw: Math.PI, pitch: -0.02 } },
    );
  });
  [9.95, 11.43].forEach((lz, idx) => {
    addBox(
      `bed_den_lounger_${idx}`,
      `Sun Lounger Daybed ${idx + 1}`,
      'Lie Down',
      'bed',
      -11.2,
      0.38,
      lz,
      2.22,
      0.68,
      0.94,
      { pose: { x: -10.75, eyeY: 0.88, z: lz, yaw: Math.PI / 2, pitch: 0.14 } },
    );
  });
  [17.95, 19.25].forEach((bz, idx) => {
    addBox(
      `seat_den_wood_bench_${idx}`,
      'Garden Wooden Bench',
      'Sit Down',
      'seat',
      -15.2,
      0.48,
      bz,
      0.72,
      0.94,
      1.26,
      { pose: { x: -15.05, eyeY: 1.16, z: bz, yaw: -Math.PI / 2, pitch: -0.02 } },
    );
  });
  [17.0, 18.2].forEach((ez, idx) => {
    addBox(
      `seat_den_east_sofa_${idx}`,
      'Outdoor White Sofa',
      'Sit Down',
      'seat',
      -9.95,
      0.32,
      ez,
      1.02,
      0.64,
      1.22,
      { pose: { x: -10.05, eyeY: 1.12, z: ez, yaw: Math.PI / 2, pitch: -0.02 } },
    );
  });
  addBox(
    'seat_den_chair_1',
    'Outdoor Lounge Chair',
    'Sit Down',
    'seat',
    -14.2,
    0.42,
    20.5,
    0.86,
    0.84,
    0.86,
    { pose: { x: -14.12, eyeY: 1.12, z: 20.42, yaw: -0.35, pitch: -0.02 } },
  );
  addBox(
    'seat_den_chair_2',
    'Outdoor Lounge Chair',
    'Sit Down',
    'seat',
    -11.4,
    0.42,
    20.5,
    0.86,
    0.84,
    0.86,
    { pose: { x: -11.48, eyeY: 1.12, z: 20.42, yaw: 0.35, pitch: -0.02 } },
  );
  [-15.0, -13.8].forEach((sx, idx) => {
    addBox(
      `seat_sauna_bench_${idx}`,
      'Cedar Sauna Bench',
      'Sit & Relax',
      'seat',
      sx,
      0.72,
      4.68,
      1.24,
      0.86,
      0.76,
      { pose: { x: sx, eyeY: 1.28, z: 4.78, yaw: Math.PI, pitch: -0.04 } },
    );
  });

  // =========================================================================
  // 7. GIRLS' BEDROOM: 7 Beds, 2 Orange Armchairs, Emerald Hollywood Vanity
  // =========================================================================
  [3.6, 5.2, 6.8, 8.4].forEach((bz, idx) => {
    addBox(
      `bed_girls_east_${idx}`,
      `Girls' Bed E${idx + 1}`,
      'Lie Down',
      'bed',
      -3.05,
      0.42,
      bz,
      2.1,
      0.84,
      1.18,
      { pose: { x: -2.42, eyeY: 0.84, z: bz, yaw: Math.PI / 2, pitch: 0.14 } },
    );
  });
  [5.4, 6.9, 8.4].forEach((bz, idx) => {
    addBox(
      `bed_girls_west_${idx}`,
      `Girls' Bed W${idx + 1}`,
      'Lie Down',
      'bed',
      -7.95,
      0.42,
      bz,
      2.1,
      0.84,
      1.18,
      { pose: { x: -8.58, eyeY: 0.84, z: bz, yaw: -Math.PI / 2, pitch: 0.14 } },
    );
  });
  [2.5, 3.65].forEach((cz, idx) => {
    addBox(
      `seat_girls_chair_${idx}`,
      'Orange Lounge Armchair',
      'Sit Down',
      'seat',
      -8.2,
      0.44,
      cz,
      0.86,
      0.86,
      0.86,
      { pose: { x: -8.08, eyeY: 1.14, z: cz, yaw: -Math.PI / 2 + 0.15, pitch: -0.02 } },
    );
  });
  addBox(
    'app_girls_vanity',
    'Emerald Hollywood Vanity',
    'Use Vanity Mirror',
    'appliance',
    -5.5,
    1.15,
    1.44,
    6.4,
    2.1,
    0.72,
    { applianceAction: 'vanity' },
  );

  // =========================================================================
  // 8. BOYS' BEDROOM: 8 Beds, 2 Red-Orange Armchairs, Wardrobe & Mirror
  // =========================================================================
  [-7.8, -6.3, -4.8, -3.3, -1.8].forEach((bz, idx) => {
    addBox(
      `bed_boys_east_${idx}`,
      `Boys' Bed E${idx + 1}`,
      'Lie Down',
      'bed',
      -3.05,
      0.42,
      bz,
      2.1,
      0.84,
      1.18,
      { pose: { x: -2.42, eyeY: 0.84, z: bz, yaw: Math.PI / 2, pitch: 0.14 } },
    );
  });
  [-7.8, -6.3, -4.8].forEach((bz, idx) => {
    addBox(
      `bed_boys_west_${idx}`,
      `Boys' Bed W${idx + 1}`,
      'Lie Down',
      'bed',
      -7.95,
      0.42,
      bz,
      2.1,
      0.84,
      1.18,
      { pose: { x: -8.58, eyeY: 0.84, z: bz, yaw: -Math.PI / 2, pitch: 0.14 } },
    );
  });
  [-2.4, -1.15].forEach((cz, idx) => {
    addBox(
      `seat_boys_chair_${idx}`,
      'Red-Orange Armchair',
      'Sit Down',
      'seat',
      -8.2,
      0.44,
      cz,
      0.86,
      0.86,
      0.86,
      { pose: { x: -8.08, eyeY: 1.14, z: cz, yaw: -Math.PI / 2 - 0.12, pitch: -0.02 } },
    );
  });
  addBox(
    'app_boys_wardrobe',
    'Boys Wardrobe & Mirror',
    'Inspect Wardrobe',
    'appliance',
    -5.6,
    1.14,
    0.52,
    6.4,
    2.24,
    0.68,
    { applianceAction: 'wardrobe' },
  );

  // =========================================================================
  // 9. STORAGE ROOM: Roll-Up Shutter, Cubbies, Wire Shelving, Utility Cart
  // =========================================================================
  addBox(
    'app_storage_shutter',
    'Storage Roll-Up Shutter',
    'Check Delivery Shutter',
    'appliance',
    -8.02,
    1.28,
    -10.5,
    0.3,
    2.55,
    2.0,
    { applianceAction: 'storage_shutter' },
  );
  addBox(
    'app_storage_cubbies',
    'Storage Cubby Cabinets',
    'Check Weekly Supplies',
    'appliance',
    -5.2,
    0.55,
    -9.12,
    4.65,
    1.1,
    0.64,
    { applianceAction: 'storage_supplies' },
  );
  addBox(
    'app_storage_rack',
    'Chrome Shelving & Cart',
    'Inspect Task Supplies',
    'appliance',
    -4.7,
    0.96,
    -11.72,
    4.2,
    1.95,
    0.72,
    { applianceAction: 'storage_supplies' },
  );

  // =========================================================================
  // 10. CONFESSION ROOM: Curved Yellow/Teal Crescent Sofa & Foreground Stool
  // =========================================================================
  [-14.7, -13.7, -12.7].forEach((sz, idx) => {
    addBox(
      `seat_confession_sofa_${idx}`,
      'Confession Room Sofa',
      'Sit Down',
      'seat',
      8.98,
      0.48,
      sz,
      1.08,
      0.94,
      0.92,
      { pose: { x: 8.88, eyeY: 1.18, z: sz, yaw: Math.PI / 2, pitch: -0.02 } },
    );
  });
  addBox(
    'seat_confession_stool',
    'Confession Room Stool',
    'Sit Down',
    'seat',
    6.75,
    0.26,
    -13.65,
    0.88,
    0.52,
    0.88,
    { pose: { x: 6.75, eyeY: 1.14, z: -13.65, yaw: -Math.PI / 2, pitch: 0.04 } },
  );

  // =========================================================================
  // 11. ACTIVITY AREA: Weekly Task Stage Podium
  // =========================================================================
  addBox(
    'app_activity_stage',
    'Weekly Task Stage',
    'Inspect Arena Stage',
    'appliance',
    4.7,
    0.22,
    -24.5,
    6.8,
    0.44,
    2.2,
    { applianceAction: 'pbb_stage' },
  );

  // =========================================================================
  // 12. 2F CONTROL ROOM: Operator Swivel Chair facing Video Wall & Consoles
  // =========================================================================
  addBox(
    'seat_control_operator',
    'Control Room Operator Chair',
    'Sit at Console',
    'seat',
    32.6,
    0.44,
    8.15,
    0.86,
    0.88,
    0.86,
    { pose: { x: 32.6, eyeY: 1.24, z: 8.22, yaw: Math.PI, pitch: -0.08 } },
  );

  return spots;
}

import type { AabbCollider, PhysicsPropState } from './types';

export interface PlayerBody {
  x: number;
  y: number; // feet elevation (0 = floor)
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  eyeHeight: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  crouching: boolean;
  walkDistance: number;
}

export interface PlayerInputState {
  forward: number; // -1..1
  right: number; // -1..1
  sprint: boolean;
  crouch: boolean;
  jumpPressed: boolean; // edge-triggered
  yaw: number;
}

export const GRAVITY = -19.5;
export const WALK_SPEED = 4.3;
export const SPRINT_SPEED = 6.9;
export const CROUCH_SPEED = 2.4;
export const JUMP_VELOCITY = 6.6;
export const STAND_EYE_HEIGHT = 1.66;
export const CROUCH_EYE_HEIGHT = 1.08;
export const PLAYER_RADIUS = 0.34;
export const COYOTE_TIME = 0.11;
export const JUMP_BUFFER_TIME = 0.12;

export function createPlayerBody(x: number, z: number): PlayerBody {
  return {
    x,
    y: 0,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    radius: PLAYER_RADIUS,
    eyeHeight: STAND_EYE_HEIGHT,
    grounded: true,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    crouching: false,
    walkDistance: 0,
  };
}

/**
 * Resolve 2D circle vs AABB penetration on the XZ plane so the player slides
 * smoothly along walls and corners without ever tunneling or snagging.
 */
export function resolveCircleVsAabbs(
  x: number,
  z: number,
  radius: number,
  colliders: AabbCollider[],
  footY = 0,
): { x: number; z: number; collided: boolean } {
  let outX = x;
  let outZ = z;
  let collided = false;

  // Two passes stabilize corner resolutions cleanly
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.maxY !== undefined && footY >= c.maxY - 0.05) continue;
      if (c.minY !== undefined && footY + 1.6 <= c.minY) continue;

      const closestX = Math.max(c.minX, Math.min(outX, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(outZ, c.maxZ));
      const dx = outX - closestX;
      const dz = outZ - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        collided = true;
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          outX += (dx / dist) * overlap;
          outZ += (dz / dist) * overlap;
        } else {
          // Center inside AABB: push out along shallowest axis
          const penLeft = Math.abs(outX - c.minX);
          const penRight = Math.abs(c.maxX - outX);
          const penTop = Math.abs(outZ - c.minZ);
          const penBottom = Math.abs(c.maxZ - outZ);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) outX = c.minX - radius;
          else if (minPen === penRight) outX = c.maxX + radius;
          else if (minPen === penTop) outZ = c.minZ - radius;
          else outZ = c.maxZ + radius;
        }
      }
    }
  }

  return { x: outX, z: outZ, collided };
}

/**
 * Advance first-person player physics by clamped dt (<= 0.05s).
 */
export function stepPlayerPhysics(
  body: PlayerBody,
  input: PlayerInputState,
  colliders: AabbCollider[],
  rawDt: number,
  standEyeHeight = STAND_EYE_HEIGHT,
): { landed: boolean; jumped: boolean; stepMoved: number } {
  const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
  body.crouching = input.crouch;

  // Smooth eye height transition (scales cleanly with Chibi true-to-size height)
  const crouchEye = Math.max(0.88, standEyeHeight * (CROUCH_EYE_HEIGHT / STAND_EYE_HEIGHT));
  const targetEye = body.crouching ? crouchEye : standEyeHeight;
  body.eyeHeight += (targetEye - body.eyeHeight) * (1 - Math.exp(-14 * dt));

  // Coyote time & jump buffering
  if (body.grounded) {
    body.coyoteTimer = COYOTE_TIME;
  } else {
    body.coyoteTimer = Math.max(0, body.coyoteTimer - dt);
  }
  if (input.jumpPressed) {
    body.jumpBufferTimer = JUMP_BUFFER_TIME;
  } else {
    body.jumpBufferTimer = Math.max(0, body.jumpBufferTimer - dt);
  }

  // Forward/Right vectors from camera yaw (Three.js camera looks down -Z when yaw=0)
  const sinY = Math.sin(input.yaw);
  const cosY = Math.cos(input.yaw);
  const fwdX = -sinY;
  const fwdZ = -cosY;
  const rightX = cosY;
  const rightZ = -sinY;

  let wishX = fwdX * input.forward + rightX * input.right;
  let wishZ = fwdZ * input.forward + rightZ * input.right;
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 1) {
    wishX /= wishLen;
    wishZ /= wishLen;
  }

  const maxSpeed = body.crouching
    ? CROUCH_SPEED
    : input.sprint
      ? SPRINT_SPEED
      : WALK_SPEED;

  const accel = body.grounded ? 16 : 6;
  const blend = 1 - Math.exp(-accel * dt);
  body.vx += (wishX * maxSpeed - body.vx) * blend;
  body.vz += (wishZ * maxSpeed - body.vz) * blend;

  // Jump execution
  let jumped = false;
  if (body.jumpBufferTimer > 0 && body.coyoteTimer > 0) {
    body.vy = JUMP_VELOCITY;
    body.grounded = false;
    body.coyoteTimer = 0;
    body.jumpBufferTimer = 0;
    jumped = true;
  }

  // Gravity & vertical integration
  body.vy += GRAVITY * dt;
  const prevGrounded = body.grounded;
  body.y += body.vy * dt;

  let landed = false;
  if (body.y <= 0) {
    body.y = 0;
    if (!prevGrounded && body.vy < -2.2) {
      landed = true;
    }
    body.vy = 0;
    body.grounded = true;
  }

  // Horizontal integration + sliding collision
  const prevX = body.x;
  const prevZ = body.z;
  const nextX = body.x + body.vx * dt;
  const nextZ = body.z + body.vz * dt;
  const resolved = resolveCircleVsAabbs(nextX, nextZ, body.radius, colliders, body.y);

  // Damp velocity component along blocked normal
  if (Math.abs(resolved.x - nextX) > 1e-4) body.vx *= 0.25;
  if (Math.abs(resolved.z - nextZ) > 1e-4) body.vz *= 0.25;

  body.x = resolved.x;
  body.z = resolved.z;

  const stepMoved = body.grounded ? Math.hypot(body.x - prevX, body.z - prevZ) : 0;
  body.walkDistance += stepMoved;

  return { landed, jumped, stepMoved };
}

/**
 * Create initial interactive rigid-body props placed in Activity Area & Gym.
 */
export function createInitialPhysicsProps(): PhysicsPropState[] {
  return [
    {
      id: 'prop_task_ball_1',
      label: 'Task Arena Ball',
      kind: 'ball',
      x: 4.4,
      y: 0.26,
      z: -20.8,
      vx: 0,
      vy: 0,
      vz: 0,
      radius: 0.26,
      halfHeight: 0.26,
      restitution: 0.72,
      friction: 0.985,
      color: 0xe64833,
      held: false,
    },
    {
      id: 'prop_task_ball_2',
      label: 'Blue Challenge Sphere',
      kind: 'ball',
      x: 6.2,
      y: 0.26,
      z: -21.4,
      vx: 0,
      vy: 0,
      vz: 0,
      radius: 0.26,
      halfHeight: 0.26,
      restitution: 0.74,
      friction: 0.985,
      color: 0x2574d8,
      held: false,
    },
    {
      id: 'prop_crate_1',
      label: 'Weekly Task Crate A',
      kind: 'crate',
      x: 1.8,
      y: 0.34,
      z: -22.2,
      vx: 0,
      vy: 0,
      vz: 0,
      radius: 0.36,
      halfHeight: 0.34,
      restitution: 0.22,
      friction: 0.88,
      color: 0xc99153,
      held: false,
    },
    {
      id: 'prop_crate_2',
      label: 'Weekly Task Crate B',
      kind: 'crate',
      x: 2.65,
      y: 0.34,
      z: -22.2,
      vx: 0,
      vy: 0,
      vz: 0,
      radius: 0.36,
      halfHeight: 0.34,
      restitution: 0.22,
      friction: 0.88,
      color: 0xb87e42,
      held: false,
    },
    {
      id: 'prop_med_ball',
      label: 'Gym Medicine Ball',
      kind: 'medicine_ball',
      x: 12.2,
      y: 0.2,
      z: 16.5,
      vx: 0,
      vy: 0,
      vz: 0,
      radius: 0.2,
      halfHeight: 0.2,
      restitution: 0.56,
      friction: 0.96,
      color: 0xe59f1f,
      held: false,
    },
  ];
}

/**
 * Step rigid-body physics props (gravity, floor bounce, wall bounce, player bump).
 * Returns strongest impact speed for procedural bounce audio feedback.
 */
export function stepPhysicsProps(
  props: PhysicsPropState[],
  player: PlayerBody,
  colliders: AabbCollider[],
  rawDt: number,
): { maxImpactSpeed: number } {
  const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
  let maxImpactSpeed = 0;

  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (p.held) continue;

    // Gravity
    p.vy += GRAVITY * dt;

    // Integrate
    const nextX = p.x + p.vx * dt;
    const nextZ = p.z + p.vz * dt;
    p.y += p.vy * dt;

    // Floor bounce
    if (p.y < p.halfHeight) {
      p.y = p.halfHeight;
      if (Math.abs(p.vy) > 0.9) {
        maxImpactSpeed = Math.max(maxImpactSpeed, Math.abs(p.vy));
        p.vy = -p.vy * p.restitution;
      } else {
        p.vy = 0;
      }
      // Rolling / sliding ground friction
      const drag = Math.pow(p.friction, dt * 60);
      p.vx *= drag;
      p.vz *= drag;
      if (Math.hypot(p.vx, p.vz) < 0.02) {
        p.vx = 0;
        p.vz = 0;
      }
    }

    // Wall collisions with elastic bounce
    const res = resolveCircleVsAabbs(nextX, nextZ, p.radius, colliders, p.y - p.halfHeight);
    if (res.collided) {
      if (Math.abs(res.x - nextX) > 1e-4) {
        maxImpactSpeed = Math.max(maxImpactSpeed, Math.abs(p.vx));
        p.vx = -p.vx * p.restitution;
      }
      if (Math.abs(res.z - nextZ) > 1e-4) {
        maxImpactSpeed = Math.max(maxImpactSpeed, Math.abs(p.vz));
        p.vz = -p.vz * p.restitution;
      }
    }
    p.x = res.x;
    p.z = res.z;

    // Player push-kick collision
    const dx = p.x - player.x;
    const dz = p.z - player.z;
    const minDist = p.radius + player.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist && distSq > 1e-6 && p.y < player.y + 1.4) {
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const nz = dz / dist;
      const overlap = minDist - dist;
      p.x += nx * overlap;
      p.z += nz * overlap;
      const pushSpeed = Math.max(2.2, Math.hypot(player.vx, player.vz) * 1.15);
      p.vx += nx * pushSpeed * 0.65;
      p.vz += nz * pushSpeed * 0.65;
      maxImpactSpeed = Math.max(maxImpactSpeed, pushSpeed * 0.45);
    }
  }

  // Prop-to-prop elastic collisions
  for (let i = 0; i < props.length; i++) {
    for (let j = i + 1; j < props.length; j++) {
      const a = props[i];
      const b = props[j];
      if (a.held || b.held) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const minD = a.radius + b.radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 1e-6 && Math.abs(a.y - b.y) < a.halfHeight + b.halfHeight) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const nz = dz / d;
        const overlap = (minD - d) * 0.5;
        a.x -= nx * overlap;
        a.z -= nz * overlap;
        b.x += nx * overlap;
        b.z += nz * overlap;
        const relVn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
        if (relVn < 0) {
          const e = Math.min(a.restitution, b.restitution);
          const imp = -(1 + e) * relVn * 0.5;
          a.vx -= imp * nx;
          a.vz -= imp * nz;
          b.vx += imp * nx;
          b.vz += imp * nz;
          maxImpactSpeed = Math.max(maxImpactSpeed, Math.abs(relVn));
        }
      }
    }
  }

  return { maxImpactSpeed };
}

/**
 * Pure, allocation-free slab ray-vs-AABB intersection against registered furniture,
 * bed, chair, and appliance InteractSpots. Allows 100+ objects to be interactable
 * with zero extra GPU draw calls or unmerged meshes.
 */
export function raycastInteractSpots(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  spots: ReadonlyArray<import('./types').InteractSpot>,
  maxDist = 3.4,
): { spot: import('./types').InteractSpot; distance: number } | null {
  let bestSpot: import('./types').InteractSpot | null = null;
  let bestDist = maxDist;

  const invDx = Math.abs(dx) > 1e-8 ? 1 / dx : Number.POSITIVE_INFINITY;
  const invDy = Math.abs(dy) > 1e-8 ? 1 / dy : Number.POSITIVE_INFINITY;
  const invDz = Math.abs(dz) > 1e-8 ? 1 / dz : Number.POSITIVE_INFINITY;

  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    // Fast coarse reject
    const cx = (s.minX + s.maxX) * 0.5;
    const cz = (s.minZ + s.maxZ) * 0.5;
    const rx = (s.maxX - s.minX) * 0.5 + bestDist;
    const rz = (s.maxZ - s.minZ) * 0.5 + bestDist;
    if (Math.abs(ox - cx) > rx || Math.abs(oz - cz) > rz) continue;

    let tmin = 0;
    let tmax = bestDist;

    if (Number.isFinite(invDx)) {
      const tx1 = (s.minX - ox) * invDx;
      const tx2 = (s.maxX - ox) * invDx;
      tmin = Math.max(tmin, Math.min(tx1, tx2));
      tmax = Math.min(tmax, Math.max(tx1, tx2));
    } else if (ox < s.minX || ox > s.maxX) {
      continue;
    }

    if (Number.isFinite(invDy)) {
      const ty1 = (s.minY - oy) * invDy;
      const ty2 = (s.maxY - oy) * invDy;
      tmin = Math.max(tmin, Math.min(ty1, ty2));
      tmax = Math.min(tmax, Math.max(ty1, ty2));
    } else if (oy < s.minY || oy > s.maxY) {
      continue;
    }

    if (Number.isFinite(invDz)) {
      const tz1 = (s.minZ - oz) * invDz;
      const tz2 = (s.maxZ - oz) * invDz;
      tmin = Math.max(tmin, Math.min(tz1, tz2));
      tmax = Math.min(tmax, Math.max(tz1, tz2));
    } else if (oz < s.minZ || oz > s.maxZ) {
      continue;
    }

    if (tmax >= tmin && tmax >= 0 && tmin < bestDist) {
      bestDist = tmin;
      bestSpot = s;
    }
  }

  return bestSpot ? { spot: bestSpot, distance: bestDist } : null;
}


// The game's rules and state, with no drawing and no browser in it: a turkey that runs
// in place while the farm scrolls past, jumping and double-flapping over fences, hay
// bales, foxes and the farmer, collecting corn and golden feathers. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react (sounds,
// announcements) without the world knowing about screens. Pools are allocated once at
// boot; nothing here allocates after createWorld returns.

import {
  FIELD, LEVEL, LIVES, OBSTACLE, PICKUP, PLAYER, SPEED,
} from './config.js';

export const KIND_FENCE = 'fence';
export const KIND_HAY = 'hay';
export const KIND_FOX = 'fox';
export const KIND_FARMER = 'farmer';
export const KIND_CORN = 'corn';
export const KIND_FEATHER = 'feather';

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_FEATHER = 4;
export const EVENT_OVER = 8;
export const EVENT_LEVEL = 16;
export const EVENT_SHIELD = 32;

const OBSTACLE_POOL = 24;
const PICKUP_POOL = 36;
const PARTICLE_POOL = 90;

/** Sizes per obstacle kind: [width, height, extra leftward speed]. */
const OBSTACLE_DEFS = {
  [KIND_FENCE]: { w: 48, h: 56, extra: 0 },
  [KIND_HAY]: { w: 74, h: 88, extra: 0 },
  [KIND_FOX]: { w: 86, h: 50, extra: 130 },
  [KIND_FARMER]: { w: 58, h: 104, extra: 45 },
};

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function createWorld(random) {
  const groundTop = FIELD.groundY - PLAYER.height;
  const player = {
    x: PLAYER.x, y: groundTop, vy: 0, w: PLAYER.width, h: PLAYER.height,
    onGround: true, jumpsUsed: 0, invulnerable: 0, runPhase: 0,
  };
  const obstacles = [];
  for (let i = 0; i < OBSTACLE_POOL; i += 1) {
    obstacles.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, w: 0, h: 0, extra: 0, phase: 0 });
  }
  const pickups = [];
  for (let i = 0; i < PICKUP_POOL; i += 1) {
    pickups.push({ active: false, kind: KIND_CORN, x: 0, y: 0, w: 30, h: 30, phase: 0 });
  }
  const particles = [];
  for (let i = 0; i < PARTICLE_POOL; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 4, color: '#fff' });
  }

  const state = {
    player, obstacles, pickups, particles,
    score: 0, bonus: 0, distance: 0, lives: LIVES, level: 1,
    elapsed: 0, speed: SPEED.start, shield: false, feathers: 0,
    obstacleTimer: 1.2, cornTimer: 1.6, featherTimer: 9, dustTimer: 0,
    /** Total pixels scrolled, for the parallax scenery: advances even on the title screen. */
    scroll: 0,
  };

  function reset() {
    player.y = groundTop;
    player.vy = 0;
    player.onGround = true;
    player.jumpsUsed = 0;
    player.invulnerable = 0;
    player.runPhase = 0;
    for (const o of obstacles) o.active = false;
    for (const p of pickups) p.active = false;
    for (const p of particles) p.active = false;
    state.score = 0;
    state.bonus = 0;
    state.distance = 0;
    state.lives = LIVES;
    state.level = 1;
    state.elapsed = 0;
    state.speed = SPEED.start;
    state.shield = false;
    state.feathers = 0;
    state.obstacleTimer = 1.4;
    state.cornTimer = 1.8;
    state.featherTimer = 9;
    state.dustTimer = 0;
    state.scroll = 0;
  }

  function free(list) {
    for (let i = 0; i < list.length; i += 1) if (!list[i].active) return list[i];
    return null;
  }

  function burst(x, y, color, count, power) {
    let made = 0;
    for (let i = 0; i < particles.length && made < count; i += 1) {
      const p = particles[i];
      if (p.active) continue;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = (random() - 0.5) * power * 2;
      p.vy = -random() * power;
      p.life = 0.45 + random() * 0.4;
      p.maxLife = p.life;
      p.size = 3 + random() * 5;
      p.color = color;
      made += 1;
    }
  }

  function dust() {
    const p = free(particles);
    if (p === null) return;
    p.active = true;
    p.x = player.x + 8 + random() * 20;
    p.y = FIELD.groundY - 4;
    p.vx = -state.speed * 0.25 - random() * 30;
    p.vy = -20 - random() * 40;
    p.life = 0.4;
    p.maxLife = 0.4;
    p.size = 4 + random() * 4;
    p.color = 'rgba(190, 150, 100, 0.7)';
  }

  function pickKind() {
    // Foxes and the farmer only join the chase once the run has warmed up.
    const roll = random();
    if (state.level >= 3 && roll < 0.2) return KIND_FARMER;
    if (state.level >= 2 && roll < 0.42) return KIND_FOX;
    if (roll < 0.72) return KIND_FENCE;
    return KIND_HAY;
  }

  function spawnObstacle() {
    // Keep some running room between obstacles: refuse while the rightmost one
    // still crowds the spawn line. The gap grows with speed, so a jump's air time
    // always fits between two obstacles. (Checked against live positions, not the
    // spawn position — the obstacle keeps moving left after it appears.)
    const gap = OBSTACLE.minGap + state.speed * 0.55;
    for (let i = 0; i < obstacles.length; i += 1) {
      const o = obstacles[i];
      if (o.active && o.x > FIELD.width - gap) return;
    }
    const o = free(obstacles);
    if (o === null) return;
    const kind = pickKind();
    const def = OBSTACLE_DEFS[kind];
    o.active = true;
    o.kind = kind;
    o.w = def.w;
    o.h = def.h;
    o.extra = def.extra;
    o.x = FIELD.width + 40 + random() * 160;
    o.y = FIELD.groundY - def.h;
    o.phase = random() * Math.PI * 2;
  }

  function spawnCornArc() {
    // Three cobs in a little arc, the middle one high enough to reward a jump.
    const baseX = FIELD.width + 60 + random() * 120;
    const heights = [0, 78, 0];
    for (let i = 0; i < 3; i += 1) {
      const p = free(pickups);
      if (p === null) return;
      p.active = true;
      p.kind = KIND_CORN;
      p.w = 30;
      p.h = 30;
      p.x = baseX + i * 52;
      p.y = FIELD.groundY - 34 - heights[i];
      p.phase = random() * Math.PI * 2;
    }
  }

  function spawnFeather() {
    const p = free(pickups);
    if (p === null) return;
    p.active = true;
    p.kind = KIND_FEATHER;
    p.w = 36;
    p.h = 36;
    // High up: only a well-timed double-flap reaches it.
    p.x = FIELD.width + 80;
    p.y = FIELD.groundY - 240;
    p.phase = 0;
  }

  function obstacleInterval() {
    return Math.max(
      OBSTACLE.minInterval,
      OBSTACLE.interval - OBSTACLE.intervalPerLevel * (state.level - 1),
    );
  }

  /**
   * One fixed step. `jump` is an edge (one press), `dive` is held. With `harmless`
   * set (the title screen's backdrop) the farm scrolls and the turkey runs, but
   * nothing can hurt it and nothing scores.
   */
  function step(dt, jump, dive, harmless) {
    let events = 0;
    state.elapsed += dt;
    // The scenery always scrolls, even on the title screen; the score, level and
    // speed ramp only advance in a real run.
    state.scroll += state.speed * dt;
    if (!harmless) {
      state.distance += (state.speed * dt) / 40;
      const level = Math.min(LEVEL.max, 1 + Math.floor(state.distance / LEVEL.metres));
      if (level > state.level) {
        state.level = level;
        events |= EVENT_LEVEL;
      }
      state.speed = Math.min(SPEED.max, SPEED.start + SPEED.perMetre * state.distance);
    }

    // --- the turkey's vertical motion ---
    if (jump) {
      if (player.onGround) {
        player.vy = PLAYER.jumpVelocity;
        player.onGround = false;
        player.jumpsUsed = 1;
      } else if (player.jumpsUsed <= PLAYER.extraJumps) {
        player.vy = PLAYER.flapVelocity;
        player.jumpsUsed += 1;
        burst(player.x + 10, player.y + player.h, '#fff6e8', 6, 120);
      }
    }
    if (dive && !player.onGround) player.vy = Math.max(player.vy, PLAYER.diveVelocity);
    else if (!player.onGround) player.vy += PLAYER.gravity * dt;
    player.y += player.vy * dt;
    if (player.y >= groundTop) {
      if (!player.onGround && player.vy > 500) burst(player.x + 20, FIELD.groundY, 'rgba(190, 150, 100, 0.8)', 8, 160);
      player.y = groundTop;
      player.vy = 0;
      player.onGround = true;
      player.jumpsUsed = 0;
    }
    if (player.onGround) {
      player.runPhase += dt * state.speed * 0.045;
      state.dustTimer -= dt;
      if (state.dustTimer <= 0) {
        dust();
        state.dustTimer = 0.13;
      }
    }
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    // --- spawning ---
    state.obstacleTimer -= dt;
    if (state.obstacleTimer <= 0) {
      spawnObstacle();
      state.obstacleTimer += obstacleInterval() + random() * OBSTACLE.jitter;
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnCornArc();
      state.cornTimer += PICKUP.cornInterval + random() * PICKUP.cornJitter;
    }
    state.featherTimer -= dt;
    if (state.featherTimer <= 0) {
      spawnFeather();
      state.featherTimer += PICKUP.featherInterval + random() * PICKUP.featherJitter;
    }

    // --- the world scrolls left ---
    const scroll = state.speed * dt;
    for (let i = 0; i < obstacles.length; i += 1) {
      const o = obstacles[i];
      if (!o.active) continue;
      o.x -= scroll + o.extra * dt;
      o.phase += dt * 9;
      if (o.x + o.w < -80) {
        o.active = false;
        if (!harmless && (o.kind === KIND_FOX || o.kind === KIND_FARMER)) state.bonus += 5;
      }
    }
    for (let i = 0; i < pickups.length; i += 1) {
      const p = pickups[i];
      if (!p.active) continue;
      p.x -= scroll;
      p.phase += dt * 4;
      if (p.x + p.w < -40) p.active = false;
    }
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt - scroll * 0.4;
      p.y += p.vy * dt;
      p.vy += 500 * dt;
    }

    if (harmless) return events;

    // --- collisions ---
    const hit = {
      x: player.x + PLAYER.hitInset,
      y: player.y + 4,
      w: player.w - PLAYER.hitInset * 2,
      h: player.h - 4,
    };
    for (let i = 0; i < obstacles.length; i += 1) {
      const o = obstacles[i];
      if (!o.active) continue;
      const box = { x: o.x + 6, y: o.y + 4, w: o.w - 12, h: o.h - 4 };
      if (!overlaps(hit, box)) continue;
      if (state.shield) {
        state.shield = false;
        o.active = false;
        burst(o.x + o.w / 2, o.y + o.h / 2, '#78c8ff', 16, 260);
        events |= EVENT_SHIELD;
        continue;
      }
      if (player.invulnerable > 0) continue;
      o.active = false;
      state.lives -= 1;
      player.invulnerable = PLAYER.invulnerable;
      burst(player.x + player.w / 2, player.y + 10, '#c96a1e', 18, 300);
      events |= EVENT_HIT;
      if (state.lives === 0) {
        events |= EVENT_OVER;
        break;
      }
    }
    for (let i = 0; i < pickups.length; i += 1) {
      const p = pickups[i];
      if (!p.active) continue;
      if (!overlaps(hit, p)) continue;
      p.active = false;
      if (p.kind === KIND_CORN) {
        state.bonus += PICKUP.cornPoints;
        burst(p.x + 15, p.y + 15, '#f2c94c', 8, 160);
        events |= EVENT_PICKUP;
      } else {
        state.bonus += PICKUP.featherPoints;
        state.feathers += 1;
        state.shield = true;
        burst(p.x + 18, p.y + 18, '#ffd94d', 20, 240);
        events |= EVENT_FEATHER;
      }
    }

    state.score = Math.floor(state.distance) + state.bonus;
    return events;
  }

  reset();
  return { state, reset, step };
}

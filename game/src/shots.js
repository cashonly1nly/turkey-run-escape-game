// The screenshot scenes behind ?shot=start|play|feather|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot, so the frame is what a short game really looks like and the same seed
// always gives the same frame.
//
// The pilot watches the nearest obstacle ahead and jumps when it is one jump away;
// it flaps again if it is still too low to clear a tall hay bale. The feather scene
// runs until the turkey actually earns a golden feather (and its shield). The end
// scene's pilot is deliberately sloppy — it jumps far too late — so a hurried player's
// fate is what the frame shows: the farmer closing in on a turkey with no lives left.
import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER, KIND_FEATHER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const FEATHER_LIMIT_SECONDS = 75;
const END_LIMIT_SECONDS = 600;

/** How far ahead, in pixels of travel, the pilot starts its jump: timed so the turkey
 * is near the top of its arc when the obstacle passes underneath. */
const JUMP_TIME = 0.36;
/** How far ahead the sloppy pilot starts its jump: already overlapping, far too late. */
const LATE_AHEAD = -12;

function nearestObstacle(state) {
  let found = null;
  for (let i = 0; i < state.obstacles.length; i += 1) {
    const o = state.obstacles[i];
    if (!o.active) continue;
    if (o.x + o.w < state.player.x) continue;
    if (found === null || o.x < found.x) found = o;
  }
  return found;
}

function nearestFeather(state) {
  let found = null;
  for (let i = 0; i < state.pickups.length; i += 1) {
    const p = state.pickups[i];
    if (!p.active || p.kind !== KIND_FEATHER) continue;
    if (p.x + p.w < state.player.x) continue;
    if (found === null || p.x < found.x) found = p;
  }
  return found;
}

/** True when the pilot would press jump this step. */
function pilotJump(state, late) {
  const player = state.player;
  const o = nearestObstacle(state);
  if (o !== null) {
    const gap = o.x - (player.x + player.w);
    const ahead = late ? LATE_AHEAD : 30 + (state.speed + o.extra) * JUMP_TIME;
    if (player.onGround) return gap < ahead && gap > -20;
    // Mid-air: flap again when still too low to clear the obstacle ahead.
    if (!late && player.jumpsUsed <= PLAYER.extraJumps && gap < 120 && player.vy > 0) {
      return player.y + player.h > o.y + 30;
    }
    return false;
  }
  // Nothing to dodge: chase a golden feather when one is ahead.
  if (!late) {
    const feather = nearestFeather(state);
    if (feather !== null) {
      const gap = feather.x - (player.x + player.w);
      if (player.onGround) return gap < 260 && gap > 0;
      if (player.jumpsUsed <= PLAYER.extraJumps) {
        return gap < 130 && player.y > feather.y + feather.h;
      }
    }
  }
  return false;
}

function runFor(world, seconds, late, until) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const events = world.step(STEP, pilotJump(world.state, late), false, false);
    if (until && until(world.state)) return { done: true, over: false };
    if (events & EVENT_OVER) return { done: false, over: true };
  }
  return { done: false, over: false };
}

/**
 * Set `world` to the named scene (start, play, feather or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'feather' && name !== 'end') {
    // Attract mode: the farm scrolls and the turkey runs, but nothing scores.
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, pilotJump(world.state, false), false, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'feather') {
    const result = runFor(world, FEATHER_LIMIT_SECONDS, false, (s) => s.shield || s.feathers > 0);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    runFor(world, END_LIMIT_SECONDS, true, null);
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  runFor(world, PLAY_SECONDS, false, null);
  return { screen: SCREEN_PLAY, best: world.state.score };
}

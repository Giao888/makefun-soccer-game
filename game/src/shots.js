// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world, steered by the same autopilot that
// drives attract mode, so every frame is what a short game really looks like
// and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 25;
const GOAL_LIMIT_SECONDS = 300;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 60;

/**
 * Run the world forward with the autopilot until `stop` says so (or the step
 * budget runs out), returning the events the last step raised.
 */
function runFor(world, seconds, skill, stop) {
  let events = 0;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const control = world.autopilotControl(skill);
    events = world.step(STEP, control, false, null);
    if (stop && stop(events)) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    // A full 25 s of open play; if the frame lands in a goal celebration,
    // let it finish so the cover is a clean mid-match frame.
    runFor(world, PLAY_SECONDS, { shootRange: 300, shootiness: 1 }, null);
    if (world.state.phase === 'goal') {
      for (let i = 0; i < 3 / STEP && world.state.phase === 'goal'; i += 1) {
        world.step(STEP, null, true, null);
      }
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    // Attack hard with a weaker keeper until someone scores, then freeze
    // 0.8 s into the GOAL! celebration.
    world.state.tuning.gk = 0.55;
    runFor(world, GOAL_LIMIT_SECONDS, { shootRange: 430, shootiness: 2.4 }, (e) => (e & EVENT_GOAL) !== 0);
    if (world.state.phase === 'goal') {
      for (let i = 0; i < 0.8 / STEP; i += 1) world.step(STEP, null, true, null);
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    // A hurried game: the keeper is a step slower, so the 2:00 match ends
    // with a score on the board (golden goal settles a tie).
    world.state.tuning.gk = 0.6;
    runFor(world, END_LIMIT_SECONDS, { shootRange: 260, shootiness: 1.4 }, (e) => (e & EVENT_FULLTIME) !== 0);
    return { screen: world.state.phase === 'over' ? SCREEN_OVER : SCREEN_PLAY };
  }
  // start: a staged kick-off under the title screen.
  for (let i = 0; i < START_SECONDS / STEP; i += 1) {
    world.step(STEP, null, true, null);
  }
  return { screen: SCREEN_TITLE };
}

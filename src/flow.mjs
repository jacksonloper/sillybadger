// The prize screens, which Down opens. Each device goes through them by itself, so where it
// has got to is kept for each device, not with the pet. A flow is { mode, ... }:
//   menu: choose between a new prize and looking through the old ones. `note` is what to say
//   wait: a prize is being made. `asked` is when, and `had` is how many there were
//   look: looking at prize `number`. `isNew` if it has just been won
import { PRIZE_MAKING } from "./pet.mjs";

export const FLOW_IDLE = 3 * 60 * 1000; // after this long without a press, it's back to the badger

const menu = (note) => ({ mode: "menu", note });

async function askForOne(store, now, startMaking) {
  const { answer, prize, asked, minutes } = await store.askForPrize(now);
  if (answer === "ready") {
    await store.takePrize(prize.id);
    return { mode: "look", number: prize.number, isNew: true };
  }
  if (answer === "ok") startMaking();
  if (answer === "ok" || answer === "making") return { mode: "wait", asked: asked ?? now, had: await store.countPrizes() };
  if (answer === "unwell") return menu("It needs an A or B to win a prize. Look after it!");
  if (answer === "soon") return menu(`It just won one! Try again in ${minutes} min.`);
  return menu("No new prizes today. Sorry!");
}

/**
 * What a press does in the prize screens. Gives { flow }, where a null flow means going
 * back to the badger, and `surprise` that the press should then count as a surprise.
 */
export async function pressInFlow(store, flow, button, now, startMaking) {
  if (flow.mode === "wait") {
    const count = await store.countPrizes();
    if (count > flow.had) {
      const prize = await store.getPrize(count);
      await store.takePrize(prize.id);
      return { flow: { mode: "look", number: count, isNew: true } };
    }
    if (now - flow.asked > PRIZE_MAKING) return { flow: menu("That prize got lost. Try again!") };
    return { flow: { ...flow, note: "Nearly ready! Press again." } };
  }
  if (flow.mode === "look" && (button === "up" || button === "down")) {
    const count = await store.countPrizes();
    if (!count) return { flow: menu("No prizes yet!") };
    const number = flow.number + (button === "up" ? -1 : 1); // they start at the newest, so next is older
    return { flow: { mode: "look", number: ((number - 1 + count) % count) + 1 } };
  }
  if (flow.mode === "look") return { flow: button === "c" ? null : menu() };
  if (button === "a") return { flow: await askForOne(store, now, startMaking) };
  if (button === "b") {
    const count = await store.countPrizes();
    return { flow: count ? { mode: "look", number: count } : menu("No prizes yet! Get a new one.") };
  }
  return { flow: null, surprise: button === "down" };
}

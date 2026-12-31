import { createPrizesHandler } from "../../src/handler.mjs";
import * as store from "../../src/state.mjs";

export default createPrizesHandler(store);

export const config = { path: "/api/prizes" };

import { createHandler } from "../../src/handler.mjs";
import * as store from "../../src/state.mjs";

export default createHandler(store);

export const config = { path: "/api/screen" };

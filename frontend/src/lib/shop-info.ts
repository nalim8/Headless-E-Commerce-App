import { cache } from "react";

import { api } from "./api";

/** Shop settings (shipping threshold, …) once per server render. */
export const getShopInfo = cache(api.shop);

import type { APIRoute } from "astro";

import script from "../../../../scripts/install.ps1?raw";

export const GET: APIRoute = () => new Response(script);

import { z } from "zod";

// Without this setting zod probes `new Function` on the first object schema,
// and the extension CSP reports the attempt as an error.
z.config({ jitless: true });

export { z };

// Copies ../../web-automation-skill and the shared installer into this package (runs on npm pack / publish).
import { bundle } from "../installer-core/bundle.js";

bundle(new URL("./", import.meta.url), ["web-automation-skill"]);

import assert from "node:assert/strict";
import { chooseRotation } from "../src/receipt_rotation.ts";

const decision = chooseRotation({ activeDeployments: 2, graceHours: 0 });
assert.deepEqual(decision, { grace_hours: 24, reason: "active deployments need an overlap window" });
console.log("rotation decision test passed");

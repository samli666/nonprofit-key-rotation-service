import { InfraiClient } from "./infrai_client.ts";
import { rotateTemporaryKey, verifyDelivery } from "./receipt_rotation.ts";

const key = process.env.INFRAI_API_KEY;
if (!key) throw new Error("Set INFRAI_API_KEY before running the example");
const infrai = new InfraiClient(key);
const oldKeyId = process.env.OLD_KEY_ID;
if (!oldKeyId) throw new Error("Set OLD_KEY_ID to an existing account key id");

const result = await rotateTemporaryKey(infrai, oldKeyId, Number(process.env.ACTIVE_DEPLOYMENTS ?? "1"));
const deliveryBody = JSON.stringify({ event: "account.updated", key_id: oldKeyId });
const secret = process.env.WEBHOOK_SECRET ?? "local-webhook-secret";
import { createHmac } from "node:crypto";
const signature = `sha256=${createHmac("sha256", secret).update(deliveryBody).digest("hex")}`;
console.log({ ...result, deliveryVerified: verifyDelivery(secret, deliveryBody, signature) });

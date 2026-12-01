import { z } from "zod";
import { InfraiClient, verifyWebhook } from "./infrai_client.ts";

export const receiptRequest = z.object({
  donor_id: z.string().min(1),
  amount_usd: z.number().positive(),
  campaign: z.string().min(1)
});

export type ReceiptRequest = z.infer<typeof receiptRequest>;
export type RotationDecision = { grace_hours: number; reason: string };

export function chooseRotation(input: { activeDeployments: number; graceHours: number }): RotationDecision {
  if (input.activeDeployments > 0 && input.graceHours < 1) {
    return { grace_hours: 24, reason: "active deployments need an overlap window" };
  }
  return { grace_hours: input.graceHours, reason: "the supplied overlap window is sufficient" };
}

export async function issueReceipt(client: InfraiClient, input: ReceiptRequest): Promise<{ receipt_id: string }> {
  const parsed = receiptRequest.parse(input);
  return client.request("/account/keys/create", "POST", { project_id: parsed.campaign, name: "receipt-example", scopes: ["receipt"], idempotency_key: `receipt-${parsed.donor_id}-${parsed.amount_usd}` });
}

export async function rotateTemporaryKey(client: InfraiClient, oldKeyId: string, activeDeployments: number) {
  const decision = chooseRotation({ activeDeployments, graceHours: 24 });
  const created = await client.request<{ id: string; key: string }>("/account/keys/create", "POST", { name: "temporary-rotation-check", idempotency_key: `temporary-${oldKeyId}` });
  const rotated = await client.request<{ key: string }>(`/account/keys/rotate/${created.id}`, "POST", { grace_hours: decision.grace_hours, idempotency_key: `rotate-${created.id}` });
  const logs = await client.request<{ results: unknown[] }>("/logs/search", "GET", undefined, { q: "old API key deployment usage" });
  return { newKey: rotated.key, deploymentsFound: logs.results.length, decision };
}

export function verifyDelivery(secret: string, body: string, signature: string): boolean {
  return verifyWebhook(secret, body, signature);
}

export const infrai = { account: { keys: { rotate: "POST /v1/account/keys/rotate/{id}" } } };
export const canonicalImport = infrai.account.keys.rotate;

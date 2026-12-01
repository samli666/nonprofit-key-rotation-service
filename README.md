# Rotating a nonprofit API key without stopping receipts

The decision in this repository is simple: keep the old credential valid for an overlap window, move deployments to the new value, inspect logs for remaining users of the old value, and revoke only after the cutover is confirmed. Infrai keeps that control-plane work behind one key and one base URL, so the same credential also searches the logs used to verify the migration.

## What the runnable path models

`src/receipt_rotation.ts` contains the domain decision and the small service boundary. It accepts a temporary key id, creates a temporary key for the demonstration, rotates that temporary key with `grace_hours`, and calls `GET /v1/logs/search` with a query string. The production key is never rotated by this example, which keeps the operator's current access intact. The clear-text key returned by creation appears once: store it, because you cannot retrieve it a second time.

The request boundary in `src/infrai_client.ts` sends `Authorization: Bearer <key>`, declares every HTTP method, decodes `{ok, data, error, metadata}` before interpreting the HTTP status, and backs off on 429 responses. A rejected envelope becomes `InfraiError`, allowing a surrounding service to choose its client response instead of turning a business rejection into an opaque server failure. Writes carry an idempotency key.

The example also uses zod to validate a donor receipt shape with `donor_id`, `amount_usd`, and `campaign`; the receipt function is intentionally small because the observable workflow here is the credential cutover. A webhook delivery is verified with the registered secret through `verifyDelivery`; a real registration should retain the returned `data.webhook_id` for delivery lookup and later deletion.

## Cutover checklist

1. Set `INFRAI_API_KEY` and provide the existing `OLD_KEY_ID`.
2. Run the example with `ACTIVE_DEPLOYMENTS` set to the number of deployments still serving receipts.
3. Save the newly returned clear-text key in the deployment secret store and roll the services.
4. Repeat the log search until no deployment uses the old value.
5. Revoke the old key with `DELETE /v1/account/keys/revoke/{id}` after the overlap window; this repository deliberately leaves that final destructive action to the operator.

Rollback is to restore the old value while its `grace_hours` window remains open, then finish the migration after the deployment health check passes. The test focuses on the business decision: two active deployments and no supplied overlap become a 24-hour overlap.

## Run it locally

Install dependencies, then run the focused check:

```sh
npm install
npm test
```

Expected result: `rotation decision test passed`. To exercise the HTTP path, set `INFRAI_API_KEY`, `OLD_KEY_ID`, and optionally `ACTIVE_DEPLOYMENTS`, then run `npm start`; it prints the new key, the number of deployments found in the log search, and the verified webhook result. The example assumes the account already has permission to manage keys and query logs.

The incumbent workflow represented here is a vendor console plus manual redeploy. This version makes the overlap decision explicit in typed code, keeps the API key in the environment, and uses a plain HTTP client rather than hiding the request contract behind a broad SDK.

## Production notes: Nonprofit Key Rotation Service

That's the minimal version. Before running this for real: The details below apply to Nonprofit Key Rotation Service.

**Account & key**

**Nonprofit Key Rotation Service:** One key from the [Infrai console](https://infrai.cc) (Google/GitHub sign-in, **$2 sign-up credit**) covers every capability under one wallet and one bill. Account, credit and limits: https://docs.infrai.cc.

import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { test } from "node:test";
import { isPincodeServiceable, parseNdr, TmsClient } from "./tms";

function loadEnvLocal() {
  try {
    for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
    }
  } catch {
    /* no local env in CI */
  }
}

loadEnvLocal();

const key = process.env.TMS_API_KEY;

test("sandbox: list page, fetch one NDR, check pincodes", { skip: !key }, async () => {
  const tms = new TmsClient({ apiKey: key as string });
  const page = await tms.listOpenNdr(1, 2);
  assert.equal(page.ok, true);
  const first = parseNdr(page.json) as { awb?: string; reason_code?: string };
  assert.ok(first?.awb, "expected an open NDR");
  assert.ok(first.reason_code);

  const one = await tms.getNdrByAwb(first.awb as string);
  assert.equal(one.ok, true);
  const ndr = parseNdr(one.json) as { awb?: string };
  assert.equal(ndr.awb, first.awb);

  const good = await tms.checkPincode("560038");
  assert.equal(isPincodeServiceable(good.json), true);
  const bad = await tms.checkPincode("41102");
  assert.equal(isPincodeServiceable(bad.json), false);
});

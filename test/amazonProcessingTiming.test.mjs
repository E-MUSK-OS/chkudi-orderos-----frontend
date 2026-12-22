import assert from "node:assert/strict";
import test from "node:test";
import { measure, scanGap } from "../src/app/dashboard/report/order-processing/timing.ts";

const at = (seconds) => new Date(seconds * 1000).toISOString();
const batch = {
  startedAt: at(0),
  packedAt: at(90),
  parcels: [{ scannedAt: at(60) }, { scannedAt: at(80) }, { scannedAt: at(110) }],
};

test("parallel work is counted once in total time", () => {
  const row = measure(batch, 500000);
  assert.equal(row.total, 110000);
  assert.equal(row.packing, 90000);
  assert.equal(row.scanning, 50000);
  assert.equal(row.overlap, 30000);
  assert.equal(row.status, "Completed");
  assert.equal(scanGap(row.parcels, 0), null);
  assert.equal(scanGap(row.parcels, 2), 30000);
});

test("both clocks run until confirmed and the final scan stops the batch", () => {
  const run = { ...batch, packedAt: null, parcels: [{ scannedAt: at(60) }, { scannedAt: null }] };
  const row = measure(run, 75000);
  assert.equal(row.packing, 75000);
  assert.equal(row.scanning, 15000);
  assert.equal(row.status, "Packing + scanning");
  assert.equal(row.pending, 1);
  assert.equal(measure({ ...run, packedAt: at(70) }, 75000).status, "Scanning");
  assert.equal(measure({ ...batch, packedAt: null }, 120000).packing, null);
  assert.equal(measure({ ...batch, packedAt: at(130) }, 140000).total, 110000);
});

test("empty batches and single scans have no invented intervals", () => {
  assert.equal(measure({ ...batch, parcels: [] }, 150000).total, null);
  assert.equal(measure({ ...batch, parcels: [batch.parcels[0]] }, 150000).scanning, 0);
});

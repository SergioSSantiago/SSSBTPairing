import assert from "node:assert/strict";
import test from "node:test";
import {
  formatMac,
  hex,
  isEmptyReport,
  isSixaxisMasterReport,
  macFromDeviceReport,
  macFromMasterReport,
  masterReport,
  masterReportBluez,
  masterReportSized,
  parseMac,
  sameMac,
} from "./mac.js";

test("parse accepts colon, dot and dash separators", () => {
  const mac = parseMac("00:24:33:aa:8e:b6");
  assert.deepEqual([...mac], [0x00, 0x24, 0x33, 0xaa, 0x8e, 0xb6]);
  assert.equal(formatMac(parseMac("00.24.33.AA.8E.B6")), "00:24:33:AA:8E:B6");
  assert.equal(formatMac(parseMac("00-24-33-aa-8e-b6")), "00:24:33:AA:8E:B6");
  assert.equal(parseMac("00:24:33"), null);
  assert.equal(parseMac("00:24:33:aa:8e:zz"), null);
});

test("master report matches the ds3pair payload", () => {
  const mac = parseMac("00:24:33:AA:8E:B6");
  assert.equal(hex(masterReport(mac)), "01 00 00 24 33 aa 8e b6");
  assert.equal(hex(masterReportBluez(mac)), "01 00 24 33 aa 8e b6");
  assert.ok(sameMac(macFromMasterReport(masterReport(mac)), mac));
  const withId = new Uint8Array([0xf5, ...masterReport(mac)]);
  assert.ok(sameMac(macFromMasterReport(withId), mac));
  assert.ok(sameMac(macFromMasterReport(masterReportBluez(mac)), mac));
  assert.equal(macFromMasterReport(new Uint8Array([0xff, 0xff, 0x00, 0x34, 0xc7, 0x31, 0x2f, 0x6f, 0xfe])), null);
});

test("feature 0xF2 address is the displayed controller address", () => {
  const prefix = new Uint8Array([0xf2, 0xff, 0xff, 0x00, 0x34, 0xc7, 0x31, 0x2f, 0x6f, 0xfe]);
  assert.equal(formatMac(macFromDeviceReport(prefix)), "34:C7:31:2F:6F:FE");
  assert.equal(macFromDeviceReport(prefix.subarray(0, 9)), null);
  assert.equal(isSixaxisMasterReport(masterReportBluez(parseMac("34:C7:31:2F:6F:FE"))), true);
  assert.equal(isSixaxisMasterReport(prefix), false);
  const controller = parseMac("34:C7:31:2F:6F:FE");
  const wide = masterReportSized(controller, 49);
  assert.equal(hex(masterReportSized(controller, 8)), "01 00 34 c7 31 2f 6f fe");
  assert.equal(wide.length, 49);
  assert.equal(hex(wide.subarray(0, 8)), "01 00 34 c7 31 2f 6f fe");
  assert.equal(wide[48], 0);
  assert.equal(isEmptyReport(new Uint8Array(49)), true);
  assert.equal(isEmptyReport(prefix), false);
});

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
  const mac = parseMac("00:24:33:11:22:33");
  assert.deepEqual([...mac], [0x00, 0x24, 0x33, 0x11, 0x22, 0x33]);
  assert.equal(formatMac(parseMac("00.24.33.11.22.33")), "00:24:33:11:22:33");
  assert.equal(formatMac(parseMac("00-24-33-11-22-33")), "00:24:33:11:22:33");
  assert.equal(parseMac("00:24:33"), null);
  assert.equal(parseMac("00:24:33:aa:8e:zz"), null);
});

test("master report matches the ds3pair payload", () => {
  const mac = parseMac("00:24:33:11:22:33");
  assert.equal(hex(masterReport(mac)), "01 00 00 24 33 11 22 33");
  assert.equal(hex(masterReportBluez(mac)), "01 00 24 33 11 22 33");
  assert.ok(sameMac(macFromMasterReport(masterReport(mac)), mac));
  const withId = new Uint8Array([0xf5, ...masterReport(mac)]);
  assert.ok(sameMac(macFromMasterReport(withId), mac));
  assert.ok(sameMac(macFromMasterReport(masterReportBluez(mac)), mac));
  assert.equal(macFromMasterReport(new Uint8Array([0xff, 0xff, 0x00, 0x34, 0xc7, 0x31, 0x2f, 0x6f, 0xfe])), null);
});

test("feature 0xF2 address is the displayed controller address", () => {
  const prefix = new Uint8Array([0xf2, 0xff, 0xff, 0x00, 0x11, 0x22, 0x33, 0x44, 0x55, 0x66]);
  assert.equal(formatMac(macFromDeviceReport(prefix)), "11:22:33:44:55:66");
  assert.equal(macFromDeviceReport(prefix.subarray(0, 9)), null);
  assert.equal(isSixaxisMasterReport(masterReportBluez(parseMac("11:22:33:44:55:66"))), true);
  assert.equal(isSixaxisMasterReport(prefix), false);
  const controller = parseMac("11:22:33:44:55:66");
  const wide = masterReportSized(controller, 49);
  assert.equal(hex(masterReportSized(controller, 8)), "01 00 11 22 33 44 55 66");
  assert.equal(wide.length, 49);
  assert.equal(hex(wide.subarray(0, 8)), "01 00 11 22 33 44 55 66");
  assert.equal(wide[48], 0);
  assert.equal(isEmptyReport(new Uint8Array(49)), true);
  assert.equal(isEmptyReport(prefix), false);
});

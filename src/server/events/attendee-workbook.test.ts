import assert from "node:assert/strict";
import { test } from "node:test";
import ExcelJS from "exceljs";
import { buildAttendeeWorkbook } from "./attendee-workbook";

test("builds an Excel attendee sheet with contact details and no order column", async () => {
  const file = await buildAttendeeWorkbook("Yola Live Night", [
    {
      buyerName: "Ada Attendee",
      buyerEmail: "ada@example.com",
      buyerPhone: null,
      ticketName: "Regular",
      status: "checked_in",
      checkedInAt: new Date("2026-11-18T10:00:00.000Z"),
      createdAt: new Date("2026-11-18T09:00:00.000Z"),
    },
  ]);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(file);

  const worksheet = workbook.getWorksheet("Attendees");
  assert.ok(worksheet);
  assert.deepEqual(
    Array.from({ length: 7 }, (_, index) =>
      worksheet.getCell(1, index + 1).value,
    ),
    [
      "Attendee",
      "Email",
      "Phone",
      "Ticket",
      "Status",
      "Checked in at",
      "Ticket issued at",
    ],
  );
  assert.equal(worksheet.getCell("A2").value, "Ada Attendee");
  assert.equal(worksheet.getCell("B2").value, "ada@example.com");
  assert.equal(worksheet.getCell("C2").value, "");
  assert.equal(worksheet.getCell("E2").value, "Checked in");
});

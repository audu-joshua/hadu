import ExcelJS from "exceljs";

type AttendeeExportRow = {
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string | null;
  ticketName: string;
  status: "pending" | "valid" | "checked_in" | "void";
  checkedInAt: Date | null;
  createdAt: Date;
};

export async function buildAttendeeWorkbook(
  eventTitle: string,
  attendees: AttendeeExportRow[],
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "hadu.";
  workbook.subject = `Attendee list for ${eventTitle}`;
  const worksheet = workbook.addWorksheet("Attendees", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  worksheet.columns = [
    { header: "Attendee", key: "buyerName", width: 28 },
    { header: "Email", key: "buyerEmail", width: 34 },
    { header: "Phone", key: "buyerPhone", width: 20 },
    { header: "Ticket", key: "ticketName", width: 24 },
    { header: "Status", key: "status", width: 18 },
    { header: "Checked in at", key: "checkedInAt", width: 23 },
    { header: "Ticket issued at", key: "createdAt", width: 23 },
  ];
  worksheet.addRows(
    attendees.map((attendee) => ({
      buyerName: attendee.buyerName,
      buyerEmail: attendee.buyerEmail,
      buyerPhone: attendee.buyerPhone ?? "",
      ticketName: attendee.ticketName,
      status: formatTicketStatus(attendee.status),
      checkedInAt: attendee.checkedInAt,
      createdAt: attendee.createdAt,
    })),
  );
  worksheet.autoFilter = { from: "A1", to: "G1" };
  worksheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  worksheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F6B6B" },
  };
  worksheet.getRow(1).alignment = { vertical: "middle" };
  worksheet.getColumn("checkedInAt").numFmt = "dd mmm yyyy hh:mm";
  worksheet.getColumn("createdAt").numFmt = "dd mmm yyyy hh:mm";

  return workbook.xlsx.writeBuffer();
}

function formatTicketStatus(status: AttendeeExportRow["status"]) {
  if (status === "checked_in") {
    return "Checked in";
  }
  if (status === "void") {
    return "Voided";
  }
  if (status === "pending") {
    return "Pending";
  }
  return "Ready";
}

import { localeTag, t } from "./i18n";

const escape = (value) =>
    String(value ?? "").replace(
        /[&<>"']/g,
        (c) =>
            ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;",
            })[c],
    );

const absenceStatus = {
    unexcused: "Unjustified",
    pending: "To review",
    excused: "Justified",
};

const clock = (value) => (value ? String(value).slice(11, 16) : "—");

/**
 * Opens a print-ready page with the present or the absent list of a day. The browser's print
 * dialog saves it as a PDF, which keeps Arabic and French names correctly shaped.
 *
 * @param {"present"|"absent"} kind
 * @param {{ date: string, rows: object[], absences: object[], dir: string, lang: string }} data
 */
export function printAttendanceList(kind, { date, rows, absences, dir, lang }) {
    const present = kind === "present";
    const lines = present
        ? rows.map((row) => [
              row.name,
              clock(row.checked_in_at),
              clock(row.checked_out_at),
              t(row.banned_at ? "Banned" : "Present"),
          ])
        : absences.map((absence) => [
              absence.user?.name,
              "—",
              "—",
              t(absenceStatus[absence.status] || "Absent"),
          ]);
    const title = t(present ? "Present members" : "Absent members");
    const day = new Intl.DateTimeFormat(localeTag(), {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    }).format(new Date(date + "T12:00:00Z"));
    const heads = [
        t("MEMBER"),
        t("CHECK-IN TIME"),
        t("EXIT TIME"),
        t("STATUS"),
    ];
    const html = `<!DOCTYPE html>
<html lang="${escape(lang)}" dir="${escape(dir)}">
<head>
<meta charset="utf-8">
<title>${escape(`attendance-${kind}-${date}`)}</title>
<style>
  @page { size: A4; margin: 16mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #142845; font: 13px/1.45 "Segoe UI", Tahoma, Arial, sans-serif; }
  header { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 14px; padding-bottom: 10px; border-bottom: 3px solid #0c4a9e; }
  h1 { margin: 0; font-size: 22px; }
  header p { margin: 2px 0 0; color: #5e6f87; }
  .count { font-size: 14px; font-weight: 700; color: #0c4a9e; }
  table { width: 100%; border-collapse: collapse; }
  th { padding: 9px 10px; background: #0c4a9e; color: #fff; font-size: 11px; letter-spacing: .04em; text-align: start; text-transform: uppercase; }
  td { padding: 9px 10px; border-bottom: 1px solid #d8e4f3; }
  tbody tr:nth-child(even) td { background: #f3f7fc; }
  tr { break-inside: avoid; }
  td:nth-child(2), td:nth-child(3) { white-space: nowrap; font-variant-numeric: tabular-nums; }
  .empty { padding: 24px; text-align: center; color: #5e6f87; }
</style>
</head>
<body>
<header>
  <div><h1>${escape(title)}</h1><p>${escape(day)}</p></div>
  <span class="count">${lines.length}</span>
</header>
<table>
  <thead><tr>${heads.map((head) => `<th>${escape(head)}</th>`).join("")}</tr></thead>
  <tbody>
    ${
        lines.length
            ? lines
                  .map(
                      (line) =>
                          `<tr>${line
                              .map(
                                  (cell, index) =>
                                      `<td${index === 0 ? ' dir="auto"' : ""}>${escape(cell)}</td>`,
                              )
                              .join("")}</tr>`,
                  )
                  .join("")
            : `<tr><td class="empty" colspan="4">—</td></tr>`
    }
  </tbody>
</table>
</body>
</html>`;
    const page = window.open("", "_blank");
    if (!page) return false;
    page.document.open();
    page.document.write(html);
    page.document.close();
    page.focus();
    setTimeout(() => page.print(), 300);
    return true;
}

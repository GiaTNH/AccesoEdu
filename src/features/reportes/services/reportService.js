export const reportService = {
  toCsv(rows, columns) {
    const escape = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const header = columns.map(column => escape(column.label)).join(',');
    const body = rows.map(row => columns.map(column => escape(row[column.key])).join(',')).join('\n');
    return `${header}\n${body}`;
  },

  downloadCsv(filename, rows, columns) {
    const blob = new Blob([this.toCsv(rows, columns)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  },
};

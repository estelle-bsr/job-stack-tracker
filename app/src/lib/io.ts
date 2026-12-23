import { normalizeApplication } from './applications'
import { statusLabel, type Application } from './types'

/** CSV columns: [application field, French header]. */
const CSV_COLUMNS = [
  ['company', 'Entreprise'],
  ['position', 'Poste'],
  ['status', 'Statut'],
  ['contract', 'Contrat'],
  ['source', 'Source'],
  ['location', 'Lieu'],
  ['address', 'Adresse'],
  ['salary', 'Salaire'],
  ['duration', 'Durée'],
  ['startDate', 'Début'],
  ['remote', 'Télétravail'],
  ['benefits', 'Avantages'],
  ['url', 'Lien'],
  ['appliedAt', 'Date envoi'],
  ['lastContactAt', 'Dernier contact'],
  ['notes', 'Notes'],
  ['createdAt', 'Créée le'],
] as const

const EXPORT_APP_NAME = 'job-stack-tracker'
const EXPORT_FORMAT_VERSION = 1
const JSON_INDENT = 2
/** Byte order mark: makes Excel read the CSV as UTF-8 (accents). */
const UTF8_BOM = '\uFEFF'
/** French Excel expects semicolons. */
const CSV_SEPARATOR = ';'
const CSV_LINE_BREAK = '\r\n'
/** Characters that make a spreadsheet treat a cell as a formula (CSV injection). */
const FORMULA_TRIGGER = /^[=+\-@\t\r]/

/* ---------- JSON ---------- */

/**
 * Serializes the applications for backup.
 * @param applications - Applications to export.
 * @returns Indented JSON with format metadata.
 */
export function toJSON(applications: Application[]): string {
  const payload = {
    app: EXPORT_APP_NAME,
    version: EXPORT_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    applications,
  }
  return JSON.stringify(payload, null, JSON_INDENT)
}

/**
 * Reads a JSON backup (or a bare array of applications).
 * @param text - File content.
 * @returns Valid applications (invalid entries are skipped).
 * @throws Error if the JSON has no list of applications.
 */
export function fromJSON(text: string): Application[] {
  const data = JSON.parse(text)
  const list: unknown = Array.isArray(data) ? data : data?.applications
  if (!Array.isArray(list)) throw new Error('Format JSON non reconnu')
  return list
    .map((entry) => normalizeApplication(entry))
    .filter((application): application is Application => application !== null)
}

/* ---------- CSV ---------- */

/**
 * Makes a value safe for a CSV cell: neutralizes formulas, quotes when needed.
 * @param value - Cell text.
 * @returns The escaped cell.
 */
function escapeCell(value: string): string {
  const neutralized = FORMULA_TRIGGER.test(value) ? `'${value}` : value
  return /[;"\n\r]/.test(neutralized) ? `"${neutralized.replace(/"/g, '""')}"` : neutralized
}

/**
 * Serializes the applications as a CSV readable by French Excel.
 * @param applications - Applications to export.
 * @returns CSV text with a UTF-8 byte order mark.
 */
export function toCSV(applications: Application[]): string {
  const header = CSV_COLUMNS.map(([, label]) => label).join(CSV_SEPARATOR)
  const rows = applications.map((application) =>
    CSV_COLUMNS.map(([field]) =>
      escapeCell(field === 'status' ? statusLabel(application.status) : String(application[field] ?? '')),
    ).join(CSV_SEPARATOR),
  )
  return UTF8_BOM + [header, ...rows].join(CSV_LINE_BREAK)
}

/**
 * Picks the separator used by a CSV file, from its first line.
 * @param source - CSV content.
 * @returns ";" or ",".
 */
function detectSeparator(source: string): string {
  const firstLine = source.split(/\r?\n/, 1)[0] ?? ''
  const semicolons = firstLine.match(/;/g)?.length ?? 0
  const commas = firstLine.match(/,/g)?.length ?? 0
  return semicolons >= commas ? ';' : ','
}

/**
 * Parses CSV text: quoted cells, line breaks inside cells, ";" or "," separator.
 * @param text - CSV content.
 * @returns Non-empty rows, each an array of cells.
 */
export function parseCSV(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '')
  const separator = detectSeparator(source)
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let insideQuotes = false

  for (let index = 0; index < source.length; index++) {
    const character = source[index]
    if (insideQuotes) {
      if (character === '"' && source[index + 1] === '"') {
        cell += '"'
        index++
      } else if (character === '"') {
        insideQuotes = false
      } else {
        cell += character
      }
    } else if (character === '"') {
      insideQuotes = true
    } else if (character === separator) {
      row.push(cell)
      cell = ''
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && source[index + 1] === '\n') index++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += character
    }
  }
  if (cell || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((cells) => cells.some((value) => value.trim()))
}

/**
 * Reads a CSV export (headers may be the French labels or the field names).
 * @param text - CSV content.
 * @returns Valid applications.
 */
export function fromCSV(text: string): Application[] {
  const [header, ...rows] = parseCSV(text)
  if (!header) return []
  const fields = header.map((title) => {
    const normalizedTitle = title.trim().toLowerCase()
    return CSV_COLUMNS.find(
      ([field, label]) => field.toLowerCase() === normalizedTitle || label.toLowerCase() === normalizedTitle,
    )?.[0]
  })
  return rows
    .map((cells) => {
      const raw: Record<string, unknown> = {}
      fields.forEach((field, column) => {
        if (field) raw[field] = cells[column]
      })
      return normalizeApplication(raw)
    })
    .filter((application): application is Application => application !== null)
}

/* ---------- Files ---------- */

/**
 * Makes the browser download a text file.
 * @param filename - Suggested file name.
 * @param content - File content.
 * @param mimeType - MIME type, e.g. "application/json".
 */
export function download(filename: string, content: string, mimeType: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

/**
 * Reads an imported JSON or CSV file.
 * @param file - File picked by the user.
 * @returns Valid applications.
 */
export async function importFile(file: File): Promise<Application[]> {
  const text = await file.text()
  return file.name.toLowerCase().endsWith('.json') ? fromJSON(text) : fromCSV(text)
}

/**
 * Copies text to the clipboard, with a fallback for browsers that refuse the modern API.
 * @param text - Text to copy.
 * @returns True if the copy succeeded.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const hiddenField = document.createElement('textarea')
    hiddenField.className = 'clipboard-fallback'
    hiddenField.value = text
    document.body.appendChild(hiddenField)
    hiddenField.select()
    const copied = document.execCommand('copy')
    hiddenField.remove()
    return copied
  }
}

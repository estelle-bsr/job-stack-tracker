/**
 * Convention check: every named function (function declaration, method, or constant holding
 * an arrow function) must be preceded by a JSDoc block. Test files are excluded.
 * Usage: node scripts/check-docs.mjs
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const SOURCE_DIRS = ['src', 'scripts']
const NAMED_FUNCTION =
  /^\s*(export\s+)?(default\s+)?((async\s+)?function\s*\*?\s*\w+|(const|let)\s+\w+\s*(:[^=]+)?=\s*(async\s*)?(\([^)]*\)|\w+)\s*(:[^=]+)?=>|const\s+\w+\s*=\s*(useCallback|lazy)\(|(constructor|(public|private|readonly|static|async|\s)*\w+)\s*\([^)]*\)\s*(:[^{]+)?\{\s*$)/
const NOT_A_METHOD = /^\s*(if|for|while|switch|catch|return|else|function)\b/

/**
 * Lists source files recursively.
 * @param dir Directory to scan.
 * @returns Paths of .ts, .tsx and .mjs files, tests excluded.
 */
function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx|mjs)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts')
      ? [path]
      : []
  })
}

/**
 * Finds named functions without a JSDoc block in a file.
 * @param path File path.
 * @returns Problems as "path:line name".
 */
function undocumented(path) {
  const lines = readFileSync(path, 'utf8').split('\n')
  return lines.flatMap((line, index) => {
    if (!NAMED_FUNCTION.test(line) || NOT_A_METHOD.test(line)) return []
    let previous = index - 1
    while (previous >= 0 && /^\s*(\/\/.*)?$/.test(lines[previous])) previous -= 1
    return previous >= 0 && lines[previous].trim().endsWith('*/') ? [] : [`${path}:${index + 1}  ${line.trim()}`]
  })
}

const problems = SOURCE_DIRS.flatMap(sourceFiles).flatMap(undocumented)
if (problems.length > 0) {
  console.error(`Fonctions sans commentaire JSDoc (${problems.length}) :\n${problems.join('\n')}`)
  process.exit(1)
}
console.log('Toutes les fonctions nommées sont documentées.')

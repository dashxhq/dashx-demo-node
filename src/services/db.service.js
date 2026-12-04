const fs = require('node:fs')
const { DatabaseSync } = require('node:sqlite')

const databasePath = require('../utils/databasePath')

const JSON_COLUMNS = ['avatar', 'image', 'audio', 'video']

const SqliteConstraint = Object.freeze({
  FOREIGN_KEY: 787,
  NOT_NULL: 1299,
  UNIQUE: 2067
})

if (!fs.existsSync(databasePath)) {
  throw new Error(
    `SQLite database not found at ${databasePath}. Run "yarn db:setup" first.`
  )
}

const db = new DatabaseSync(databasePath)

const toSqliteValue = (value) => {
  if (value === undefined) return null
  if (value !== null && typeof value === 'object') return JSON.stringify(value)
  return value
}

const parseJsonColumns = (row) => {
  JSON_COLUMNS.forEach((column) => {
    if (typeof row[column] === 'string') row[column] = JSON.parse(row[column])
  })
  return row
}

async function executeQuery(query, values = []) {
  const statement = db.prepare(query)
  const params = values.map(toSqliteValue)

  if (statement.columns().length === 0) {
    const { changes } = statement.run(...params)
    return { rows: [], rowCount: changes }
  }

  const rows = statement.all(...params).map(parseJsonColumns)
  return { rows, rowCount: rows.length }
}

module.exports = { executeQuery, SqliteConstraint }

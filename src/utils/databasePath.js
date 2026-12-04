const path = require('node:path')

module.exports = path.resolve(process.env.DATABASE_PATH || 'demo.db')

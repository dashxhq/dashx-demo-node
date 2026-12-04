require('dotenv').config({ quiet: true })

const fs = require('node:fs')
const path = require('node:path')
const { DatabaseSync } = require('node:sqlite')
const bcrypt = require('bcryptjs')

const databasePath = require('../src/utils/databasePath')

const SEED_PASSWORD = 'password'

const USERS = [
  { first_name: 'Alice', last_name: 'Johnson', email: 'alice@example.com' },
  { first_name: 'Bob', last_name: 'Smith', email: 'bob@example.com' },
  { first_name: 'Carol', last_name: 'Diaz', email: 'carol@example.com' },
  { first_name: 'Dan', last_name: 'Lee', email: 'dan@example.com' }
]

const POSTS = [
  {
    author: 'alice@example.com',
    hoursAgo: 72,
    text: 'Just joined the DashX demo. Hello, everyone!'
  },
  {
    author: 'bob@example.com',
    hoursAgo: 48,
    text: 'Weekend hike with a view worth the climb.',
    image: { url: 'https://picsum.photos/seed/dashx-hike/800/600' }
  },
  {
    author: 'carol@example.com',
    hoursAgo: 30,
    text: 'Trying out the notebook subscription this month.'
  },
  {
    author: 'dan@example.com',
    hoursAgo: 20,
    text: 'New desk setup is finally done.',
    image: { url: 'https://picsum.photos/seed/dashx-desk/800/600' }
  },
  {
    author: 'alice@example.com',
    hoursAgo: 6,
    text: 'Any tips for setting up in-app notifications?'
  },
  {
    author: 'bob@example.com',
    hoursAgo: 1,
    text: 'The coffee mug arrived today.'
  }
]

const BOOKMARKS = [
  { user: 'alice@example.com', postIndex: 1, bookmarkedHoursAgo: 40 },
  { user: 'alice@example.com', postIndex: 3, bookmarkedHoursAgo: 10 },
  { user: 'bob@example.com', postIndex: 2, bookmarkedHoursAgo: 25 },
  { user: 'carol@example.com', postIndex: 4, bookmarkedHoursAgo: 2 },
  { user: 'dan@example.com', postIndex: 0, bookmarkedHoursAgo: null }
]

const isoTimestampHoursAgo = (hours) =>
  new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()

function upsertUsers(db) {
  const encryptedPassword = bcrypt.hashSync(SEED_PASSWORD, 10)
  const upsertUser = db.prepare(
    `INSERT INTO users (first_name, last_name, email, encrypted_password) VALUES (?, ?, ?, ?)
     ON CONFLICT (email) DO UPDATE SET first_name = excluded.first_name, last_name = excluded.last_name
     RETURNING id, email, encrypted_password`
  )
  const restoreSeedPassword = db.prepare(
    'UPDATE users SET encrypted_password = ?, token_version = token_version + 1 WHERE id = ?'
  )
  const restoredPasswords = []

  const userIds = Object.fromEntries(
    USERS.map(({ first_name, last_name, email }) => {
      const user = upsertUser.get(
        first_name,
        last_name,
        email,
        encryptedPassword
      )
      const hasSeedPassword =
        user.encrypted_password === encryptedPassword ||
        bcrypt.compareSync(SEED_PASSWORD, user.encrypted_password ?? '')

      if (!hasSeedPassword) {
        restoreSeedPassword.run(encryptedPassword, user.id)
        restoredPasswords.push(user.email)
      }
      return [email, user.id]
    })
  )

  return { userIds, restoredPasswords }
}

function upsertPosts(db, userIds) {
  const findPost = db.prepare(
    'SELECT id FROM posts WHERE user_id = ? AND text = ? ORDER BY id LIMIT 1'
  )
  const insertPost = db.prepare(
    'INSERT INTO posts (user_id, text, image, created_at, updated_at) VALUES (?, ?, ?, ?, ?) RETURNING id'
  )
  const updatePostImage = db.prepare('UPDATE posts SET image = ? WHERE id = ?')

  return POSTS.map(({ author, text, image, hoursAgo }) => {
    const imageJson = image ? JSON.stringify(image) : null
    const existingPost = findPost.get(userIds[author], text)

    if (existingPost) {
      updatePostImage.run(imageJson, existingPost.id)
      return existingPost.id
    }

    const createdAt = isoTimestampHoursAgo(hoursAgo)
    return insertPost.get(
      userIds[author],
      text,
      imageJson,
      createdAt,
      createdAt
    ).id
  })
}

function upsertBookmarks(db, userIds, postIds) {
  const upsertBookmark = db.prepare(
    `INSERT INTO bookmarks (user_id, post_id, bookmarked_at) VALUES (?, ?, ?)
     ON CONFLICT (user_id, post_id) DO UPDATE SET bookmarked_at = excluded.bookmarked_at
     WHERE (bookmarks.bookmarked_at IS NULL) <> (excluded.bookmarked_at IS NULL)`
  )

  BOOKMARKS.forEach(({ user, postIndex, bookmarkedHoursAgo }) =>
    upsertBookmark.run(
      userIds[user],
      postIds[postIndex],
      bookmarkedHoursAgo === null
        ? null
        : isoTimestampHoursAgo(bookmarkedHoursAgo)
    )
  )
}

const SEED_COUNTS = {
  users: USERS.length,
  posts: POSTS.length,
  bookmarks: BOOKMARKS.length
}

const countRows = (db) =>
  Object.fromEntries(
    Object.keys(SEED_COUNTS).map((table) => [
      table,
      db.prepare(`SELECT count(*) AS count FROM ${table}`).get().count
    ])
  )

function upsertSeedData(db) {
  db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'))
  const rowsBefore = countRows(db)
  const { userIds, restoredPasswords } = upsertUsers(db)
  const postIds = upsertPosts(db, userIds)
  upsertBookmarks(db, userIds, postIds)
  return { rowsBefore, rowsAfter: countRows(db), restoredPasswords }
}

function runInTransaction(work) {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true })
  const db = new DatabaseSync(databasePath)

  try {
    db.exec('BEGIN')
    const value = work(db)
    db.exec('COMMIT')
    return value
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK')
    throw error
  } finally {
    db.close()
  }
}

const { rowsBefore, rowsAfter, restoredPasswords } =
  runInTransaction(upsertSeedData)
console.log(`Database ready at ${databasePath}`)
console.log(
  `Upserted seed data: ${Object.entries(SEED_COUNTS)
    .map(
      ([table, count]) =>
        `${count} ${table} (${rowsAfter[table] - rowsBefore[table]} new)`
    )
    .join(', ')}. Other rows were left untouched.`
)
if (restoredPasswords.length) {
  console.log(
    `Restored the seed password for ${restoredPasswords.join(', ')} and signed out their sessions.`
  )
}
console.log(
  `Sign in as ${USERS.map(({ email }) => email).join(', ')} with password "${SEED_PASSWORD}".`
)

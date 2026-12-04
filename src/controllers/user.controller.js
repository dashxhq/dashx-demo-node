const bcrypt = require('bcryptjs')

const dx = require('../services/dashx.service')
const { executeQuery, SqliteConstraint } = require('../services/db.service')

const {
  signAuthToken,
  signPasswordResetToken,
  verifyPasswordResetToken
} = require('../utils/authTokens')
const escapeHtml = require('../utils/escapeHtml')
const generateIdentityToken = require('../utils/generateIdentityToken')

const CONTACT_RECIPIENT = 'sales@dashx.com'

const registerUser = async (req, res) => {
  const { first_name, last_name, email, password } = req.body
  if (!first_name || !last_name || !email || !password) {
    return res.status(422).json({ message: 'All fields are required.' })
  }

  try {
    const {
      rows: [user]
    } = await executeQuery(
      'INSERT INTO users (first_name, last_name, email, encrypted_password) VALUES (?, ?, ?, ?) RETURNING *',
      [first_name, last_name, email, await bcrypt.hash(password, 10)]
    )

    const userData = {
      firstName: user.first_name,
      lastName: user.last_name,
      email: user.email
    }

    await dx.identify(user.id, userData)
    await dx.track('User Registered', user.id, userData)

    return res.status(201).json({ message: 'User created.' })
  } catch (error) {
    if (error?.errcode === SqliteConstraint.UNIQUE) {
      return res.status(409).json({ message: 'User already exists.' })
    }
    return res.status(500).json({ error })
  }
}

const login = async (req, res) => {
  const user = req.user

  const userData = {
    firstName: user.first_name,
    lastName: user.last_name,
    email: user.email
  }

  await dx.identify(user.id, userData)
  await dx.track('User Logged In', user.id, userData)

  const token = signAuthToken(user)
  const dashx_token = generateIdentityToken(user.id)

  res.status(200).json({ message: 'User logged in.', token, dashx_token })
}

const updateProfile = async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Unauthorized.' })
  }

  try {
    if (req.user.email !== req.body.email) {
      const existingUser = await executeQuery(
        'SELECT * FROM users WHERE email = ?',
        [req.body.email]
      )

      if (existingUser.rowCount) {
        return res.status(409).json({ message: 'Email already exist.' })
      }
    }

    const {
      rows: [user]
    } = await executeQuery(
      `UPDATE users SET first_name = ?, last_name = ?, email = ?, avatar = ?
       WHERE id = ? RETURNING id, first_name, last_name, email, avatar`,
      [
        req.body.first_name || req.user.first_name,
        req.body.last_name || req.user.last_name,
        req.body.email || req.user.email,
        req.body.avatar || req.user.avatar,
        req.user.id
      ]
    )

    dx.identify(user.id, {
      firstName: user.first_name,
      lastName: user.last_name,
      email: user.email
    })

    return res.status(200).json({ message: 'Profile updated.', user })
  } catch (error) {
    return res.status(500).json({ error })
  }
}

const unauthorizedLogin = (req, res) => {
  return res.status(401).json({ message: 'Incorrect email or password.' })
}

const forgotPassword = async (req, res) => {
  if (!req.body.email.trim()) {
    return res.status(422).json({ message: 'Email is required.' })
  }

  try {
    const users = await executeQuery('SELECT * FROM users WHERE email = ?', [
      req.body.email
    ])
    const user = users.rows[0]

    if (!user) {
      return res
        .status(404)
        .json({ message: 'This email does not exist in our records.' })
    }

    const token = signPasswordResetToken(user)

    await dx.deliver('email/forgot-password', {
      to: user.email,
      data: { token }
    })

    return res.status(200).json({
      message: 'Check your inbox for a link to reset your password.'
    })
  } catch (error) {
    return res.status(500).json({ error })
  }
}

const contact = async (req, res) => {
  const { name, email, feedback } = req.body
  if (!name || !email || !feedback) {
    return res.status(422).json({ message: 'All fields are required.' })
  }

  try {
    await dx.deliver('email', {
      content: {
        name: 'Contact us',
        from: 'noreply@dashxdemo.com',
        to: CONTACT_RECIPIENT,
        subject: 'Contact Us Form',
        html_body: `
          <mjml>
            <mj-body>
              <mj-section>
                <mj-column>
                  <mj-divider border-color="#F45E43"></mj-divider>
                  <mj-text>New contact form submission:</mj-text>
                  <mj-text>Name: ${escapeHtml(name)}</mj-text>
                  <mj-text>Email: ${escapeHtml(email)}</mj-text>
                  <mj-text>Feedback: ${escapeHtml(feedback)}</mj-text>
                  <mj-divider border-color="#F45E43"></mj-divider>
                </mj-column>
              </mj-section>
            </mj-body>
          </mjml>`
      }
    })

    return res.status(200).json({
      message: 'Thanks for reaching out! We will get back to you soon.'
    })
  } catch (error) {
    return res.status(500).json({ error })
  }
}

const resetPassword = async (req, res) => {
  if (!req.body.token) {
    return res.status(422).json({ message: 'Token is required.' })
  }

  if (!req.body.password) {
    return res.status(422).json({ message: 'Password is required.' })
  }

  try {
    const { sub: userId, ver: tokenVersion } = verifyPasswordResetToken(
      req.body.token
    )

    const { rowCount } = await executeQuery(
      `UPDATE users SET encrypted_password = ?, token_version = token_version + 1
       WHERE id = ? AND token_version = ? RETURNING id`,
      [await bcrypt.hash(req.body.password, 10), userId, tokenVersion]
    )

    if (!rowCount) {
      return res.status(422).json({ message: 'Invalid reset password link.' })
    }

    return res.status(200).json({
      message: 'You have successfully reset your password.'
    })
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res
        .status(422)
        .json({ message: 'Your reset password link has expired.' })
    }
    if (error.name === 'JsonWebTokenError') {
      return res.status(422).json({ message: 'Invalid reset password link.' })
    }
    return res.status(500).json({ error })
  }
}

const getProfile = async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Unauthorized.' })
  }

  try {
    const {
      rows: [user]
    } = await executeQuery(
      `SELECT id, first_name, last_name, email, avatar FROM users
       WHERE id = ?`,
      [req.user.id]
    )

    return res.status(200).json({ message: 'Successfully fetched.', user })
  } catch (error) {
    return res.status(500).json({ error })
  }
}

module.exports = {
  registerUser,
  login,
  getProfile,
  updateProfile,
  unauthorizedLogin,
  forgotPassword,
  contact,
  resetPassword
}

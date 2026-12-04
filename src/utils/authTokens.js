const jwt = require('jsonwebtoken')

const AUTH_AUDIENCE = 'auth'
const PASSWORD_RESET_AUDIENCE = 'password-reset'

const signAuthToken = ({ encrypted_password, token_version, ...user }) =>
  jwt.sign({ user, ver: token_version }, process.env.JWT_SECRET, {
    audience: AUTH_AUDIENCE,
    expiresIn: '7d'
  })

const signPasswordResetToken = (user) =>
  jwt.sign(
    { sub: String(user.id), ver: user.token_version },
    process.env.JWT_SECRET,
    { audience: PASSWORD_RESET_AUDIENCE, expiresIn: '15m' }
  )

const verifyPasswordResetToken = (token) =>
  jwt.verify(token, process.env.JWT_SECRET, {
    audience: PASSWORD_RESET_AUDIENCE
  })

module.exports = {
  AUTH_AUDIENCE,
  signAuthToken,
  signPasswordResetToken,
  verifyPasswordResetToken
}

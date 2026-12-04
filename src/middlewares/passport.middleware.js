const bcrypt = require('bcryptjs')
const localStrategy = require('passport-local').Strategy
const JwtStrategy = require('passport-jwt').Strategy
const ExtractJwt = require('passport-jwt').ExtractJwt

const { executeQuery } = require('../services/db.service')
const { AUTH_AUDIENCE } = require('../utils/authTokens')

module.exports = function (passport) {
  const opts = {}
  opts.jwtFromRequest = ExtractJwt.fromAuthHeaderAsBearerToken()
  opts.secretOrKey = process.env.JWT_SECRET
  opts.audience = AUTH_AUDIENCE

  passport.use(
    new localStrategy(
      {
        usernameField: 'email',
        passwordField: 'password'
      },
      async (email, password, done) => {
        try {
          const user = await executeQuery(
            'SELECT * FROM users WHERE email = ?',
            [email]
          )

          if (!user.rowCount) {
            return done(null, false)
          }

          const isPasswordMatch = await bcrypt.compare(
            password,
            user.rows[0].encrypted_password
          )

          return isPasswordMatch
            ? done(null, user.rows[0])
            : done(null, false, { message: 'Incorrect email or password.' })
        } catch (error) {
          return done(null, false, {
            message: 'Incorrect email or password.'
          })
        }
      }
    )
  )

  passport.use(
    new JwtStrategy(opts, async function (jwtPayload, done) {
      try {
        const {
          rows: [user]
        } = await executeQuery('SELECT * FROM users WHERE id = ?', [
          jwtPayload.user?.id
        ])

        if (!user || user.token_version !== jwtPayload.ver) {
          return done(null, false)
        }

        return done(null, user)
      } catch (error) {
        return done(error)
      }
    })
  )
}

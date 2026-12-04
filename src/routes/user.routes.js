const express = require('express')
const passport = require('passport')

const userController = require('../controllers/user.controller')
const {
  loginLimiter,
  registerLimiter,
  forgotPasswordLimiter,
  contactLimiter
} = require('../middlewares/rateLimit.middleware')

const router = express.Router()

//routes
router.post('/register', registerLimiter, userController.registerUser)
router.post(
  '/login',
  loginLimiter,
  passport.authenticate('local', {
    session: false,
    failureRedirect: '/unauthorized'
  }),
  userController.login
)

router.get(
  '/profile',
  passport.authenticate('jwt', { session: false }),
  userController.getProfile
)

router.patch(
  '/update-profile',
  passport.authenticate('jwt', { session: false }),
  userController.updateProfile
)

router.get('/unauthorized', userController.unauthorizedLogin)
router.post(
  '/forgot-password',
  forgotPasswordLimiter,
  userController.forgotPassword
)
router.post('/reset-password', userController.resetPassword)
router.post('/contact', contactLimiter, userController.contact)

module.exports = router

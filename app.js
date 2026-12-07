const express = require('express')
const cors = require('cors')
require('dotenv').config({ quiet: true })
const passport = require('passport')

const userRoutes = require('./src/routes/user.routes')
const postRoutes = require('./src/routes/post.routes')
const productRoutes = require('./src/routes/product.routes')
const notificationRoutes = require('./src/routes/notification.routes')

const app = express()

const trustProxy = process.env.TRUST_PROXY
if (trustProxy) {
  app.set(
    'trust proxy',
    /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy
  )
}

app.use(cors())
app.use(express.json())
app.use(function defaultToEmptyBody(req, res, next) {
  req.body ??= {}
  next()
})
app.use(passport.initialize())
require('./src/middlewares/passport.middleware')(passport)

app.use('/', userRoutes, postRoutes, productRoutes, notificationRoutes)

app.listen(process.env.PORT, process.env.HOST, (error) => {
  if (error) throw error
  console.log(`Server listening on port ${process.env.PORT}`)
})

import passport from 'passport'
import { Strategy as GoogleStrategy } from 'passport-google-oauth20'

export function configureAuth({ app, db, session }) {
  const clientID = process.env.GOOGLE_CLIENT_ID
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET
  const callbackURL = process.env.GOOGLE_CALLBACK_URL || '/auth/google/callback'
  const clientOrigin = process.env.CLIENT_ORIGIN || ''

  const authEnabled = Boolean(clientID && clientSecret)

  app.use(session)
  app.use(passport.initialize())
  app.use(passport.session())

  passport.serializeUser((user, done) => done(null, user.id))
  passport.deserializeUser((id, done) => {
    try {
      const user = db.getUserById(id)
      done(null, user)
    } catch (err) {
      done(err)
    }
  })

  if (authEnabled) {
    passport.use(new GoogleStrategy(
      { clientID, clientSecret, callbackURL },
      (_accessToken, _refreshToken, profile, done) => {
        try {
          const user = db.findOrCreateGoogleUser(profile)
          done(null, user)
        } catch (err) {
          done(err)
        }
      }
    ))
  }

  app.get('/auth/google', (req, res, next) => {
    if (!authEnabled) {
      return res.status(503).json({ error: 'Google auth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.' })
    }
    passport.authenticate('google', { scope: ['profile', 'email'] })(req, res, next)
  })

  app.get('/auth/google/callback', (req, res, next) => {
    if (!authEnabled) {
      return res.status(503).json({ error: 'Google auth is not configured.' })
    }
    passport.authenticate('google', {
      failureRedirect: `${clientOrigin}/?auth=failed`,
    })(req, res, () => {
      res.redirect(`${clientOrigin}/`)
    })
  })

  app.get('/auth/me', (req, res) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated', authEnabled })
    }
    res.json({
      id: req.user.id,
      email: req.user.email,
      name: req.user.name,
      avatar: req.user.avatar,
    })
  })

  app.post('/auth/logout', (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err)
      req.session.destroy(() => {
        res.clearCookie('connect.sid')
        res.json({ ok: true })
      })
    })
  })

  return { authEnabled }
}

export function requireAuth(req, res, next) {
  if (req.user) return next()
  return res.status(401).json({ error: 'Not authenticated' })
}

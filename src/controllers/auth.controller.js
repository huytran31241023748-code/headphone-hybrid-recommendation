import { validateCredentials } from '../validators/auth.validator.js';
import { registerAccount, loginAccount } from '../services/auth.service.js';

export const authController = {
  me(req, res) {
    res.json({ success: true, data: { authenticated: Boolean(req.user), user: req.user, authentication_implemented: true } });
  },
  async register(req, res) {
    validateCredentials(req.body, { registration: true });
    const user = await registerAccount(req.app.locals.db, req.body);
    res.status(201).json({ success: true, data: { user } });
  },
  async login(req, res) {
    validateCredentials(req.body);
    const user = await loginAccount(req.app.locals.db, req.body);
    req.app.locals.sessions.start(req, res, user);
    res.json({ success: true, data: { user } });
  },
  logout(req, res) {
    req.app.locals.sessions.logout(req, res);
    res.json({ success: true, data: null });
  },
};

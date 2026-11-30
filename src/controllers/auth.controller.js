import { validateCredentials } from '../validators/auth.validator.js';
import { registerAccount, loginAccount, logoutAccount } from '../services/auth.service.js';

export const authController = {
  me(_req, res) {
    res.json({ success: true, data: { authenticated: false, user: null, authentication_implemented: false } });
  },
  async register(req, res) {
    validateCredentials(req.body, { registration: true });
    res.status(201).json({ success: true, data: await registerAccount(req.body) });
  },
  async login(req, res) {
    validateCredentials(req.body);
    res.json({ success: true, data: await loginAccount(req.body) });
  },
  async logout(req, res) {
    await logoutAccount(req.session);
    res.json({ success: true, data: null });
  },
};

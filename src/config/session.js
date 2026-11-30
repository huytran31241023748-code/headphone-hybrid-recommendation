// TODO(authentication-api): add a server-side session store and session middleware.
// Do not enable a fake account or accept a user_id supplied by the browser.
export const sessionContract = Object.freeze({
  identityField: 'accountId',
  httpOnly: true,
  sameSite: 'lax',
  secureInProduction: true,
});

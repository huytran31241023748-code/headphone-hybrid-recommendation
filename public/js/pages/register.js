import { mountHeader } from '../components/site-header.js';
mountHeader('register');
document.querySelector('form').addEventListener('submit', (event) => event.preventDefault());
// TODO(authentication-ui): enable fields and connect API only after real sessions exist.

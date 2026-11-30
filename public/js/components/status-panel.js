export function showStatus(container, title, message, { error = false } = {}) {
  const panel = document.createElement('section');
  panel.className = `panel status-panel${error ? ' status-error' : ''}`;
  panel.setAttribute('role', error ? 'alert' : 'status');
  const icon = document.createElement('div'); icon.className = 'status-icon'; icon.textContent = error ? '!' : '♫'; icon.setAttribute('aria-hidden', 'true');
  const heading = document.createElement('h2'); heading.textContent = title;
  const copy = document.createElement('p'); copy.textContent = message;
  panel.append(icon, heading, copy); container.replaceChildren(panel);
}

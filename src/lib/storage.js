const PREFIX = "obra:";

function list(prefix = "") {
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(PREFIX) && key.slice(PREFIX.length).startsWith(prefix)) {
      keys.push(key.slice(PREFIX.length));
    }
  }
  return Promise.resolve({ keys });
}

function get(key) {
  const value = localStorage.getItem(PREFIX + key);
  return Promise.resolve({ value });
}

function set(key, value) {
  localStorage.setItem(PREFIX + key, value);
  return Promise.resolve();
}

function del(key) {
  localStorage.removeItem(PREFIX + key);
  return Promise.resolve();
}

export const storage = { list, get, set, delete: del };

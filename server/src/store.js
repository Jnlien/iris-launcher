function createStore(env) {
  if (env.DB_DRIVER === 'memory') return require('./store-memory').createStore(env);
  return require('./store-mariadb').createStore(env);
}
module.exports = { createStore };

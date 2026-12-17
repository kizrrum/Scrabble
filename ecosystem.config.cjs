module.exports = {
  apps: [
    {
      name: 'scrabble',
      script: 'dist/server.cjs',
      cwd: __dirname,
      instances: 1,
      // fork надёжнее cluster для Socket.io (нет sticky-session проблем)
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 10,
      min_uptime: '5s',
      restart_delay: 2000,
      kill_timeout: 5000,
      time: true,
      env: {
        NODE_ENV: 'production',
        PORT: 3002
      }
    }
  ]
};

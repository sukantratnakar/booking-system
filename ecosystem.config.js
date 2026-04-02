module.exports = {
  apps: [
    {
      name: 'booking-system',
      cwd: '/Users/sukantclawdbot/clawd/booking-system',
      script: 'npm',
      args: 'start',
      env: {
        PORT: 8081,
        NODE_ENV: 'production'
      },
      watch: false,
      autorestart: true,
      max_restarts: 10,
      restart_delay: 5000
    },
    {
      name: 'booking-bot',
      cwd: '/Users/sukantclawdbot/clawd/booking-system',
      script: 'npm',
      args: 'run bot',
      env: {
        NODE_ENV: 'production'
      },
      watch: false,
      autorestart: true,
      max_restarts: 10,
      restart_delay: 5000
    },
    {
      name: 'cloudflared',
      script: '/opt/homebrew/bin/cloudflared',
      args: 'tunnel run tasks',
      cwd: '/Users/sukantclawdbot/.cloudflared',
      watch: false,
      autorestart: true,
      max_restarts: 10,
      restart_delay: 5000
    }
  ]
};

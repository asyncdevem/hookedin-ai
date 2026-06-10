// PM2 Ecosystem Configuration for Production
module.exports = {
  apps: [{
    name: 'hookedin-scheduler',
    script: './dist/index.js',
    instances: 1,
    exec_mode: 'fork',
    autorestart: true,
    watch: false,
    max_memory_restart: '300M',
    env: {
      NODE_ENV: 'production',
    },
    error_file: '/var/log/hookedin-scheduler/error.log',
    out_file: '/var/log/hookedin-scheduler/out.log',
    log_file: '/var/log/hookedin-scheduler/combined.log',
    time: true,
    merge_logs: true,
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
  }],
};

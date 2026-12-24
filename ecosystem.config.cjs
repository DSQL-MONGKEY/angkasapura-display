// PM2 process manager for production (app + MQTT ingest worker).
// Postgres runs native on the host; EMQX runs as a docker container.
// See docs/DEPLOYMENT.md.
module.exports = {
  apps: [
    {
      name: "asdp-app",
      script: "node_modules/next/dist/bin/next",
      args: "start",
      cwd: "/opt/angkasapura-display",
      env: {
        NODE_ENV: "production",
        PORT: "3000",
      },
      max_restarts: 20,
      restart_delay: 3000,
      exp_backoff_restart_delay: 200,
      out_file: "logs/app.out.log",
      error_file: "logs/app.err.log",
      time: true,
      merge_logs: true,
    },
    {
      name: "asdp-worker",
      // bun runtime for the TypeScript ingest worker
      interpreter: "/usr/bin/bun",
      script: "worker/ingest.ts",
      cwd: "/opt/angkasapura-display",
      env: {
        NODE_ENV: "production",
      },
      max_restarts: 20,
      restart_delay: 3000,
      exp_backoff_restart_delay: 200,
      out_file: "logs/worker.out.log",
      error_file: "logs/worker.err.log",
      time: true,
      merge_logs: true,
    },
  ],
};

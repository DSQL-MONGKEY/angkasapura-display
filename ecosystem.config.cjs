// PM2 process manager for production (app + in-memory aggregator).
// No database: EMQX (docker) retains device telemetry; the aggregator derives
// display snapshots in memory. Site config: /etc/angkasapura-display/site.json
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
        PORT: "3001",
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
      name: "asdp-aggregator",
      // bun runtime for the TypeScript aggregator
      interpreter: "/usr/bin/bun",
      script: "aggregator/index.ts",
      cwd: "/opt/angkasapura-display",
      env: {
        NODE_ENV: "production",
      },
      max_restarts: 20,
      restart_delay: 3000,
      exp_backoff_restart_delay: 200,
      out_file: "logs/aggregator.out.log",
      error_file: "logs/aggregator.err.log",
      time: true,
      merge_logs: true,
    },
  ],
};

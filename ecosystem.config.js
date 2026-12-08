module.exports = {
  apps: [
    {
      name: 'doot',
      script: 'server/index.js',
      node_args: '-r dotenv/config',
    },
  ],
}

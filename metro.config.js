const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Keep memory usage lower when native and web bundles run together.
config.maxWorkers = 2;

module.exports = config;

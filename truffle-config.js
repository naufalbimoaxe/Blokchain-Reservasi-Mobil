const path = require("path");

module.exports = {
  contracts_build_directory: path.join(__dirname, "build/contracts"),

  networks: {
    development: {
      host: "127.0.0.1", // ⚠️ tanpa "http://"
      port: 7545,        // ⚠️ port Ganache GUI kamu
      network_id: "1337",   // gunakan "*" agar cocok dengan network mana pun di Ganache
    },
  },

  compilers: {
    solc: {
      version: "0.8.9",
    },
  },
};

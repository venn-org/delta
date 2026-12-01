// NativeWind runs the Tailwind CLI without --config, so Tailwind only finds a
// config at the project root. The real config lives in theme/.
module.exports = require("./theme/tailwind.config.js");

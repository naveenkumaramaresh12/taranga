const fs = require("fs");
const path = require("path");

exports.default = async function afterPack(context) {
  const srcNodeModules = path.join(process.cwd(), ".next", "standalone", "node_modules");
  const destNodeModules = path.join(
    context.appOutDir,
    "resources",
    "standalone",
    "node_modules"
  );

  if (!fs.existsSync(srcNodeModules)) {
    throw new Error(`Missing standalone node_modules at ${srcNodeModules}`);
  }

  console.log(`[afterPack] Copying ${srcNodeModules} -> ${destNodeModules}`);
  fs.cpSync(srcNodeModules, destNodeModules, {
    recursive: true,
    dereference: true,
    force: true,
  });
  console.log("[afterPack] standalone/node_modules copied successfully.");
};

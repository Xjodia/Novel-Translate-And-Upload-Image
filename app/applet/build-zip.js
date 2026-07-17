const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// We don't have a zip library guaranteed, let's use the system zip if it exists, or write a tiny zip implementation
try {
  execSync('zip -r public/source.zip . -x "node_modules/*" -x ".git/*" -x "dist/*"', { stdio: 'inherit' });
  console.log("Zip created at public/source.zip");
} catch (e) {
  console.error("System zip failed. Trying npm pack...");
  try {
    execSync('npm pack', { stdio: 'inherit' });
    const files = fs.readdirSync('.');
    const tgz = files.find(f => f.endsWith('.tgz'));
    if (tgz) {
      if (!fs.existsSync('public')) fs.mkdirSync('public', {recursive: true});
      fs.copyFileSync(tgz, 'public/source.tar.gz');
      console.log("Package created at public/source.tar.gz");
    }
  } catch (err) {
    console.error("npm pack failed.", err);
  }
}

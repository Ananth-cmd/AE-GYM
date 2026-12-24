// Builds the APK and copies it to the project root. Usage: npm run apk
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
const sdk = process.env.ANDROID_HOME || [join(homedir(), 'Android'), join(homedir(), 'AppData', 'Local', 'Android', 'Sdk')].find(existsSync)
if (!sdk) { console.error('Android SDK not found. Set ANDROID_HOME.'); process.exit(1) }
writeFileSync('android/local.properties', `sdk.dir=${sdk.replaceAll('\\', '/')}\n`)
const win = process.platform === 'win32'
const r = spawnSync(win ? '.\\gradlew.bat' : './gradlew', ['assembleRelease', '--console=plain', ...process.argv.slice(2)], { cwd: 'android', stdio: 'inherit', shell: win })
if (r.status !== 0) process.exit(r.status ?? 1)
copyFileSync('android/app/build/outputs/apk/release/app-release.apk', 'AE-GYM.apk')
console.log('Done: AE-GYM.apk')

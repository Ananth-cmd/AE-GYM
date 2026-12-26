// Builds the APK and copies it to the project root. Usage: npm run apk
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
const sdk = process.env.ANDROID_HOME || [join(homedir(), 'Android'), join(homedir(), 'AppData', 'Local', 'Android', 'Sdk')].find(existsSync)
if (!sdk) { console.error('Android SDK not found. Set ANDROID_HOME.'); process.exit(1) }
writeFileSync('android/local.properties', `sdk.dir=${sdk.replaceAll('\\', '/')}\n`)
const win = process.platform === 'win32'

// Android only accepts an update signed with the same key, so this is made once and then kept.
const keys = join(homedir(), '.aegym'), store = join(keys, 'release.p12'), props = join(keys, 'signing.properties')
if (!existsSync(store) || !existsSync(props)) {
  if (existsSync(store) || existsSync(props)) { console.error(`Half of the signing key is missing in ${keys}. Restore it from your copy.`); process.exit(1) }
  const home = /java\.home = (.+)/.exec(spawnSync('java', ['-XshowSettings:properties', '-version'], { encoding: 'utf8' }).stderr)?.[1].trim()
  const password = randomBytes(24).toString('hex')
  mkdirSync(keys, { recursive: true, mode: 0o700 })
  const k = spawnSync(join(home ?? '', 'bin', 'keytool'), ['-genkeypair', '-keystore', store, '-storetype', 'PKCS12', '-storepass:env', 'AE_PW', '-alias', 'aegym', '-keyalg', 'RSA', '-keysize', '4096', '-validity', '18250', '-dname', 'CN=AE GYM'], { env: { ...process.env, AE_PW: password }, encoding: 'utf8' })
  if (k.status !== 0) { console.error('Could not make the signing key.', k.stdout, k.stderr); process.exit(1) }
  writeFileSync(props, `password=${password}\n`, { mode: 0o600 })
  console.log(`Made a signing key in ${keys}. Keep a private copy of that folder.`)
}
const r = spawnSync(win ? '.\\gradlew.bat' : './gradlew', ['assembleRelease', '--console=plain', ...process.argv.slice(2)], { cwd: 'android', stdio: 'inherit', shell: win })
if (r.status !== 0) process.exit(r.status ?? 1)
copyFileSync('android/app/build/outputs/apk/release/app-release.apk', 'Oxblood.apk')
console.log('Done: Oxblood.apk')

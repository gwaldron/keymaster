import { createPrivateKey, createPublicKey, sign } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const [tag, path] = process.argv.slice(2)
if (!/^v\d+\.\d+\.\d+$/.test(tag)) throw new Error('Expected a stable release tag')
const key = createPrivateKey({
  key: Buffer.from(process.env.KEYMASTER_SIGNING_KEY, 'base64'),
  format: 'der',
  type: 'pkcs8',
})
const publicKey = createPublicKey(key).export({ format: 'jwk' })
if (
  Buffer.from(publicKey.x, 'base64url').toString('hex') !==
  readFileSync('src-tauri/update.pub', 'utf8').trim()
) {
  throw new Error('Signing key does not match the public key bundled with Keymaster')
}
// Sign the tag too, so a previous release cannot be relabeled as an upgrade.
const message = Buffer.concat([Buffer.from('Keymaster Windows x64 ' + tag + '\n'), readFileSync(path)])
writeFileSync(path + '.sig', sign(null, message, key))

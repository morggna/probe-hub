import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto"

function keyFromSecret(secret: string) {
  return createHash("sha256").update(secret).digest()
}

export function createSecretBox(appSecret: string) {
  const key = keyFromSecret(appSecret)

  return {
    encrypt(value: unknown) {
      const iv = randomBytes(12)
      const cipher = createCipheriv("aes-256-gcm", key, iv)
      const plaintext = Buffer.from(JSON.stringify(value))
      const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()])
      const tag = cipher.getAuthTag()
      return Buffer.concat([iv, tag, encrypted]).toString("base64url")
    },
    decrypt(payload: string) {
      const buffer = Buffer.from(payload, "base64url")
      const iv = buffer.subarray(0, 12)
      const tag = buffer.subarray(12, 28)
      const encrypted = buffer.subarray(28)
      const decipher = createDecipheriv("aes-256-gcm", key, iv)
      decipher.setAuthTag(tag)
      const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()])
      return JSON.parse(decrypted.toString("utf8")) as Record<string, string>
    }
  }
}

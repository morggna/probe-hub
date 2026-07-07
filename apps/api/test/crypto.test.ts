import { describe, expect, it } from "vitest"
import { createSecretBox } from "../src/services/crypto"

describe("createSecretBox", () => {
  it("encrypts and decrypts source secrets", () => {
    const box = createSecretBox("a-very-long-test-secret-for-probe-hub")
    const encrypted = box.encrypt({ password: "beszel-pass" })

    expect(encrypted).not.toContain("beszel-pass")
    expect(box.decrypt(encrypted)).toEqual({ password: "beszel-pass" })
  })
})

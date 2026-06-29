const fs = require("fs/promises");
const path = require("path");
const os = require("os");
const { DidsFileStorage } = require("../../../shared/storage/did");

describe("DidsFileStorage", () => {
  let tmpDir;
  let store;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "dids-test-"));
    store = new DidsFileStorage("defaultDid.json");
    store.filePath = path.join(tmpDir, "defaultDid.json");
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  describe("save", () => {
    it("saves a new DID entry", async () => {
      await store.save({
        did: "did:test:1",
        publicKeyHex: "0xabc",
        isDefault: false,
      });

      const entries = await store.readFile();
      expect(entries).toHaveLength(1);
      expect(entries[0]).toEqual({
        did: "did:test:1",
        publicKeyHex: "0xabc",
        isDefault: false,
      });
    });

    it("updates an existing DID entry", async () => {
      await store.save({
        did: "did:test:1",
        publicKeyHex: "0xabc",
        isDefault: false,
      });
      await store.save({
        did: "did:test:1",
        publicKeyHex: "0xdef",
        isDefault: true,
      });

      const entries = await store.readFile();
      expect(entries).toHaveLength(1);
      expect(entries[0].publicKeyHex).toBe("0xdef");
      expect(entries[0].isDefault).toBe(true);
    });

    it("unsets other defaults when saving a new default", async () => {
      await store.save({
        did: "did:test:1",
        publicKeyHex: "0xabc",
        isDefault: true,
      });
      await store.save({
        did: "did:test:2",
        publicKeyHex: "0xdef",
        isDefault: true,
      });

      const entries = await store.readFile();
      expect(entries).toHaveLength(2);
      expect(entries[0].isDefault).toBe(false);
      expect(entries[1].isDefault).toBe(true);
    });

    it("does not unset defaults when isDefault is false", async () => {
      await store.save({
        did: "did:test:1",
        publicKeyHex: "0xabc",
        isDefault: true,
      });
      await store.save({
        did: "did:test:2",
        publicKeyHex: "0xdef",
        isDefault: false,
      });

      const entries = await store.readFile();
      expect(entries[0].isDefault).toBe(true);
      expect(entries[1].isDefault).toBe(false);
    });
  });

  describe("find", () => {
    it("finds a DID entry", async () => {
      await store.save({
        did: "did:test:1",
        publicKeyHex: "0xabc",
        isDefault: false,
      });
      const entry = await store.find("did:test:1");
      expect(entry.did).toBe("did:test:1");
    });

    it("returns undefined for unknown DID", async () => {
      const entry = await store.find("did:test:unknown");
      expect(entry).toBeUndefined();
    });
  });

  describe("getDefault", () => {
    it("returns the default DID entry", async () => {
      await store.save({
        did: "did:test:1",
        publicKeyHex: "0xabc",
        isDefault: false,
      });
      await store.save({
        did: "did:test:2",
        publicKeyHex: "0xdef",
        isDefault: true,
      });

      const entry = await store.getDefault();
      expect(entry.did).toBe("did:test:2");
    });

    it("returns undefined when no default is set", async () => {
      await store.save({
        did: "did:test:1",
        publicKeyHex: "0xabc",
        isDefault: false,
      });

      const entry = await store.getDefault();
      expect(entry).toBeUndefined();
    });

    it("returns undefined from empty store", async () => {
      const entry = await store.getDefault();
      expect(entry).toBeUndefined();
    });
  });

  describe("list", () => {
    it("returns empty array from empty store", async () => {
      const entries = await store.list();
      expect(entries).toEqual([]);
    });

    it("returns all DID entries", async () => {
      await store.save({
        did: "did:test:1",
        publicKeyHex: "0x1",
        isDefault: true,
      });
      await store.save({
        did: "did:test:2",
        publicKeyHex: "0x2",
        isDefault: false,
      });

      const entries = await store.list();
      expect(entries).toHaveLength(2);
    });
  });
});

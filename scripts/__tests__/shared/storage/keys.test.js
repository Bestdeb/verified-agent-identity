const fs = require("fs/promises");
const path = require("path");
const os = require("os");
const { KeysFileStorage } = require("../../../shared/storage/keys");

describe("KeysFileStorage", () => {
  let tmpDir;
  let store;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "keys-test-"));
    store = new KeysFileStorage("kms.json");
    store.filePath = path.join(tmpDir, "kms.json");
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  describe("importKey", () => {
    it("adds a new key entry", async () => {
      await store.importKey({ alias: "key1", key: "0xabc" });
      const keys = await store.readFile();
      expect(keys).toEqual([{ alias: "key1", privateKeyHex: "0xabc" }]);
    });

    it("updates an existing key by alias", async () => {
      await store.importKey({ alias: "key1", key: "0xabc" });
      await store.importKey({ alias: "key1", key: "0xdef" });

      const keys = await store.readFile();
      expect(keys).toHaveLength(1);
      expect(keys[0].privateKeyHex).toBe("0xdef");
    });

    it("stores multiple keys with different aliases", async () => {
      await store.importKey({ alias: "key1", key: "0xaaa" });
      await store.importKey({ alias: "key2", key: "0xbbb" });

      const keys = await store.readFile();
      expect(keys).toHaveLength(2);
    });
  });

  describe("get", () => {
    it("returns the private key for a known alias", async () => {
      await store.importKey({ alias: "key1", key: "0xabc" });
      const result = await store.get({ alias: "key1" });
      expect(result).toBe("0xabc");
    });

    it("returns empty string for unknown alias", async () => {
      const result = await store.get({ alias: "nonexistent" });
      expect(result).toBe("");
    });

    it("returns empty string from empty store", async () => {
      const result = await store.get({ alias: "any" });
      expect(result).toBe("");
    });
  });

  describe("list", () => {
    it("returns empty array when no keys exist", async () => {
      const result = await store.list();
      expect(result).toEqual([]);
    });

    it("returns all keys in alias/key format", async () => {
      await store.importKey({ alias: "key1", key: "0xaaa" });
      await store.importKey({ alias: "key2", key: "0xbbb" });

      const result = await store.list();
      expect(result).toEqual([
        { alias: "key1", key: "0xaaa" },
        { alias: "key2", key: "0xbbb" },
      ]);
    });
  });
});

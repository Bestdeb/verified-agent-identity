const fs = require("fs/promises");
const path = require("path");
const os = require("os");
const {
  IdentitiesFileStorage,
} = require("../../../shared/storage/identities");

describe("IdentitiesFileStorage", () => {
  let tmpDir;
  let store;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "identities-test-"));
    store = new IdentitiesFileStorage("identities.json", tmpDir);
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  describe("load", () => {
    it("returns empty array when file does not exist", async () => {
      const data = await store.load();
      expect(data).toEqual([]);
    });

    it("returns stored data", async () => {
      const testData = [{ id: "1", name: "identity-1" }];
      await store.writeFile(testData);

      const data = await store.load();
      expect(data).toEqual(testData);
    });
  });

  describe("save", () => {
    it("adds a new item", async () => {
      await store.save("1", { id: "1", name: "identity-1" });
      const data = await store.readFile();
      expect(data).toEqual([{ id: "1", name: "identity-1" }]);
    });

    it("updates an existing item by key", async () => {
      await store.save("1", { id: "1", name: "old" });
      await store.save("1", { id: "1", name: "new" });

      const data = await store.readFile();
      expect(data).toHaveLength(1);
      expect(data[0].name).toBe("new");
    });

    it("uses custom keyName", async () => {
      await store.save("abc", { code: "abc", value: 42 }, "code");
      const data = await store.readFile();
      expect(data).toEqual([{ code: "abc", value: 42 }]);
    });

    it("updates by custom keyName", async () => {
      await store.save("abc", { code: "abc", value: 1 }, "code");
      await store.save("abc", { code: "abc", value: 2 }, "code");

      const data = await store.readFile();
      expect(data).toHaveLength(1);
      expect(data[0].value).toBe(2);
    });
  });

  describe("get", () => {
    it("returns an item by default key", async () => {
      await store.save("1", { id: "1", name: "test" });
      const item = await store.get("1");
      expect(item).toEqual({ id: "1", name: "test" });
    });

    it("returns undefined for unknown key", async () => {
      const item = await store.get("unknown");
      expect(item).toBeUndefined();
    });

    it("supports custom keyName", async () => {
      await store.save("abc", { code: "abc", value: 42 }, "code");
      const item = await store.get("abc", "code");
      expect(item).toEqual({ code: "abc", value: 42 });
    });
  });

  describe("delete", () => {
    it("deletes an existing item", async () => {
      await store.save("1", { id: "1", name: "test" });
      await store.delete("1");

      const data = await store.readFile();
      expect(data).toEqual([]);
    });

    it("throws when item is not found", async () => {
      await expect(store.delete("nonexistent")).rejects.toThrow(
        "Item with id=nonexistent not found",
      );
    });

    it("only removes the matching item", async () => {
      await store.save("1", { id: "1", name: "first" });
      await store.save("2", { id: "2", name: "second" });
      await store.delete("1");

      const data = await store.readFile();
      expect(data).toHaveLength(1);
      expect(data[0].id).toBe("2");
    });

    it("supports custom keyName", async () => {
      await store.save("abc", { code: "abc", value: 42 }, "code");
      await store.delete("abc", "code");

      const data = await store.readFile();
      expect(data).toEqual([]);
    });

    it("throws when deleting by custom keyName and not found", async () => {
      await expect(store.delete("nope", "code")).rejects.toThrow(
        "Item with code=nope not found",
      );
    });
  });
});

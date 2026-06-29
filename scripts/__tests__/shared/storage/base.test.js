const fs = require("fs/promises");
const path = require("path");
const os = require("os");
const { FileStorage } = require("../../../shared/storage/base");

describe("FileStorage", () => {
  let tmpDir;
  let storage;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "filestorage-test-"));
    storage = new FileStorage("test.json", tmpDir);
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  describe("constructor", () => {
    it("sets filePath from baseDir and filename", () => {
      const s = new FileStorage("data.json", "/tmp/mydir");
      expect(s.filePath).toBe(path.join("/tmp/mydir", "data.json"));
    });

    it("uses default baseDir when not provided", () => {
      const s = new FileStorage("data.json");
      expect(s.filePath).toBe(
        path.join(process.env.HOME, ".openclaw/billions", "data.json"),
      );
    });
  });

  describe("ensureDirectory", () => {
    it("creates nested directories", async () => {
      const nestedDir = path.join(tmpDir, "a", "b", "c");
      const s = new FileStorage("test.json", nestedDir);
      await s.ensureDirectory();

      const stat = await fs.stat(nestedDir);
      expect(stat.isDirectory()).toBe(true);
    });

    it("does not throw if directory already exists", async () => {
      await storage.ensureDirectory();
      await expect(storage.ensureDirectory()).resolves.not.toThrow();
    });
  });

  describe("readFile", () => {
    it("returns empty array when file does not exist", async () => {
      const data = await storage.readFile();
      expect(data).toEqual([]);
    });

    it("reads and parses JSON data", async () => {
      const testData = [{ id: 1, name: "test" }];
      await fs.writeFile(
        storage.filePath,
        JSON.stringify(testData),
        "utf-8",
      );

      const data = await storage.readFile();
      expect(data).toEqual(testData);
    });

    it("throws on invalid JSON", async () => {
      await fs.writeFile(storage.filePath, "not json", "utf-8");
      await expect(storage.readFile()).rejects.toThrow();
    });

    it("throws on non-ENOENT fs errors", async () => {
      // Make the file path a directory to trigger EISDIR
      await fs.mkdir(storage.filePath, { recursive: true });
      await expect(storage.readFile()).rejects.toThrow();
    });
  });

  describe("writeFile", () => {
    it("writes JSON data atomically", async () => {
      const testData = [{ id: 1, name: "test" }];
      await storage.writeFile(testData);

      const raw = await fs.readFile(storage.filePath, "utf-8");
      expect(JSON.parse(raw)).toEqual(testData);
    });

    it("creates directory if it does not exist", async () => {
      const nestedStorage = new FileStorage(
        "nested.json",
        path.join(tmpDir, "sub", "dir"),
      );
      await nestedStorage.writeFile([1, 2, 3]);

      const raw = await fs.readFile(nestedStorage.filePath, "utf-8");
      expect(JSON.parse(raw)).toEqual([1, 2, 3]);
    });

    it("overwrites existing data", async () => {
      await storage.writeFile([{ old: true }]);
      await storage.writeFile([{ new: true }]);

      const raw = await fs.readFile(storage.filePath, "utf-8");
      expect(JSON.parse(raw)).toEqual([{ new: true }]);
    });

    it("formats JSON with 2-space indent", async () => {
      await storage.writeFile({ key: "value" });
      const raw = await fs.readFile(storage.filePath, "utf-8");
      expect(raw).toBe(JSON.stringify({ key: "value" }, null, 2));
    });

    it("cleans up temp file after successful write", async () => {
      await storage.writeFile([1]);
      const tmpPath = `${storage.filePath}.tmp`;
      await expect(fs.access(tmpPath)).rejects.toThrow();
    });
  });
});

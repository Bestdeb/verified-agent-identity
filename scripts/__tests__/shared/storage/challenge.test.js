const fs = require("fs/promises");
const path = require("path");
const os = require("os");
const { ChallengeFileStorage } = require("../../../shared/storage/challenge");

describe("ChallengeFileStorage", () => {
  let tmpDir;
  let store;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "challenge-test-"));
    store = new ChallengeFileStorage("challenges.json");
    store.filePath = path.join(tmpDir, "challenges.json");
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  describe("save", () => {
    it("saves a new challenge entry", async () => {
      await store.save("did:test:1", "challenge-123");
      const entries = await store.readFile();
      expect(entries).toHaveLength(1);
      expect(entries[0].did).toBe("did:test:1");
      expect(entries[0].challenge).toBe("challenge-123");
      expect(entries[0].created_at).toBeDefined();
    });

    it("updates existing challenge for the same DID", async () => {
      await store.save("did:test:1", "old-challenge");
      await store.save("did:test:1", "new-challenge");

      const entries = await store.readFile();
      expect(entries).toHaveLength(1);
      expect(entries[0].challenge).toBe("new-challenge");
    });

    it("stores multiple challenges for different DIDs", async () => {
      await store.save("did:test:1", "c1");
      await store.save("did:test:2", "c2");

      const entries = await store.readFile();
      expect(entries).toHaveLength(2);
    });
  });

  describe("find", () => {
    it("finds an entry by DID", async () => {
      await store.save("did:test:1", "challenge-123");
      const entry = await store.find("did:test:1");
      expect(entry.challenge).toBe("challenge-123");
    });

    it("returns undefined for unknown DID", async () => {
      const entry = await store.find("did:test:unknown");
      expect(entry).toBeUndefined();
    });
  });

  describe("getChallenge", () => {
    it("returns the challenge string for a known DID", async () => {
      await store.save("did:test:1", "my-challenge");
      const challenge = await store.getChallenge("did:test:1");
      expect(challenge).toBe("my-challenge");
    });

    it("returns undefined for unknown DID", async () => {
      const challenge = await store.getChallenge("did:test:missing");
      expect(challenge).toBeUndefined();
    });
  });

  describe("list", () => {
    it("returns empty array when no challenges exist", async () => {
      const result = await store.list();
      expect(result).toEqual([]);
    });

    it("returns all challenge entries", async () => {
      await store.save("did:test:1", "c1");
      await store.save("did:test:2", "c2");

      const result = await store.list();
      expect(result).toHaveLength(2);
    });
  });

  describe("delete", () => {
    it("deletes an existing challenge entry", async () => {
      await store.save("did:test:1", "c1");
      const result = await store.delete("did:test:1");
      expect(result).toBe(true);

      const entries = await store.readFile();
      expect(entries).toHaveLength(0);
    });

    it("returns false when DID not found", async () => {
      const result = await store.delete("did:test:unknown");
      expect(result).toBe(false);
    });

    it("only removes the matching entry", async () => {
      await store.save("did:test:1", "c1");
      await store.save("did:test:2", "c2");

      await store.delete("did:test:1");

      const entries = await store.readFile();
      expect(entries).toHaveLength(1);
      expect(entries[0].did).toBe("did:test:2");
    });
  });
});

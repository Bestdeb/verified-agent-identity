const { execFileSync } = require("child_process");

jest.mock("child_process", () => ({
  execFileSync: jest.fn(),
}));

jest.mock("@0xpolygonid/js-sdk", () => ({
  bytesToHex: jest.fn((bytes) =>
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join(""),
  ),
  keyPath: jest.fn((type, id) => `${type}/${id}`),
  PROTOCOL_CONSTANTS: {
    PROTOCOL_MESSAGE_TYPE: {
      AUTHORIZATION_RESPONSE_MESSAGE_TYPE:
        "https://iden3-communication.io/authorization/1.0/response",
    },
  },
}));

jest.mock("@iden3/js-iden3-core", () => {
  const mockEthAddress = new Uint8Array([
    0xab, 0xcd, 0xef, 0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef, 0x01,
    0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef, 0x01,
  ]);
  return {
    DID: {
      parse: jest.fn((did) => ({ string: () => did })),
      idFromDID: jest.fn(() => "mock-id"),
    },
    Id: {
      ethAddressFromId: jest.fn(() => mockEthAddress),
    },
  };
});

jest.mock("uuid", () => ({
  v7: jest.fn(() => "mock-uuid-v7"),
}));

const {
  normalizeKey,
  addHexPrefix,
  createDidDocument,
  normalizedKeyPath,
  getAuthResponseMessage,
  parseArgs,
  formatError,
  outputSuccess,
  buildEthereumAddressFromDid,
  urlFormating,
  codeFormating,
  sendDirectMessage,
} = require("../../shared/utils");

describe("normalizeKey", () => {
  it("removes 0x prefix from hex string", () => {
    expect(normalizeKey("0xabcdef")).toBe("abcdef");
  });

  it("returns string unchanged if no 0x prefix", () => {
    expect(normalizeKey("abcdef")).toBe("abcdef");
  });

  it("handles empty string after 0x prefix", () => {
    expect(normalizeKey("0x")).toBe("");
  });
});

describe("addHexPrefix", () => {
  it("adds 0x prefix when missing", () => {
    expect(addHexPrefix("abcdef")).toBe("0xabcdef");
  });

  it("does not double-add 0x prefix", () => {
    expect(addHexPrefix("0xabcdef")).toBe("0xabcdef");
  });

  it("handles empty string", () => {
    expect(addHexPrefix("")).toBe("0x");
  });
});

describe("buildEthereumAddressFromDid", () => {
  it("returns hex address with 0x prefix", () => {
    const result = buildEthereumAddressFromDid("did:iden3:test:123");
    expect(result).toMatch(/^0x[0-9a-f]+$/);
  });
});

describe("createDidDocument", () => {
  it("creates a valid DID document structure", () => {
    const did = "did:iden3:test:123";
    const publicKeyHex = "0x04abc123";
    const doc = createDidDocument(did, publicKeyHex);

    expect(doc["@context"]).toEqual([
      "https://www.w3.org/ns/did/v1",
      "https://w3id.org/security/suites/secp256k1recovery-2020/v2",
    ]);
    expect(doc.id).toBe(did);
    expect(doc.verificationMethod).toHaveLength(1);
    expect(doc.verificationMethod[0].id).toBe(`${did}#ethereum-based-id`);
    expect(doc.verificationMethod[0].controller).toBe(did);
    expect(doc.verificationMethod[0].type).toBe(
      "EcdsaSecp256k1RecoveryMethod2020",
    );
    expect(doc.verificationMethod[0].publicKeyHex).toBe(publicKeyHex);
    expect(doc.verificationMethod[0].ethereumAddress).toMatch(/^0x/);
    expect(doc.authentication).toEqual([`${did}#ethereum-based-id`]);
  });
});

describe("normalizedKeyPath", () => {
  it("generates path with normalized key", () => {
    const result = normalizedKeyPath("secp256k1", "0xabc123");
    expect(result).toBe("secp256k1/abc123");
  });

  it("does not double-strip non-prefixed keys", () => {
    const result = normalizedKeyPath("secp256k1", "abc123");
    expect(result).toBe("secp256k1/abc123");
  });
});

describe("getAuthResponseMessage", () => {
  it("creates auth response message with correct structure", () => {
    const did = "did:iden3:test:123";
    const challenge = "test-challenge";
    const msg = getAuthResponseMessage(did, challenge);

    expect(msg.id).toBe("mock-uuid-v7");
    expect(msg.thid).toBe("mock-uuid-v7");
    expect(msg.from).toBe(did);
    expect(msg.to).toBe("");
    expect(msg.type).toBe(
      "https://iden3-communication.io/authorization/1.0/response",
    );
    expect(msg.body.message).toBe(challenge);
    expect(msg.body.scope).toEqual([]);
  });
});

describe("parseArgs", () => {
  const originalArgv = process.argv;

  afterEach(() => {
    process.argv = originalArgv;
  });

  it("parses --key value pairs", () => {
    process.argv = ["node", "script.js", "--did", "abc", "--key", "123"];
    const result = parseArgs();
    expect(result).toEqual({ did: "abc", key: "123" });
  });

  it("returns empty object for no args", () => {
    process.argv = ["node", "script.js"];
    const result = parseArgs();
    expect(result).toEqual({});
  });

  it("handles single arg pair", () => {
    process.argv = ["node", "script.js", "--token", "jwt-token"];
    const result = parseArgs();
    expect(result).toEqual({ token: "jwt-token" });
  });
});

describe("formatError", () => {
  it("formats error message", () => {
    const error = new Error("something went wrong");
    expect(formatError(error)).toBe("Error: something went wrong");
  });
});

describe("outputSuccess", () => {
  let consoleSpy;

  beforeEach(() => {
    consoleSpy = jest.spyOn(console, "log").mockImplementation();
  });

  afterEach(() => {
    consoleSpy.mockRestore();
  });

  it("logs string data directly", () => {
    outputSuccess("hello");
    expect(consoleSpy).toHaveBeenCalledWith("hello");
  });

  it("logs object data as formatted JSON", () => {
    outputSuccess({ key: "value" });
    expect(consoleSpy).toHaveBeenCalledWith(
      JSON.stringify({ key: "value" }, null, 2),
    );
  });
});

describe("urlFormating", () => {
  it("formats as markdown link", () => {
    expect(urlFormating("Click here", "https://example.com")).toBe(
      "[Click here](https://example.com)",
    );
  });
});

describe("codeFormating", () => {
  it("wraps data in escaped backticks", () => {
    const result = codeFormating("some code");
    expect(result).toBe("\\`\\`\\`some code\\`\\`\\`");
  });
});

describe("message sanitization (via sendDirectMessage)", () => {
  const validTarget = "did:iden3:test:123";

  beforeEach(() => {
    execFileSync.mockClear();
  });

  it("accepts plain text message", () => {
    expect(() => sendDirectMessage(validTarget, "hello world")).not.toThrow();
  });

  it("rejects message with shell pipe operator", () => {
    expect(() => sendDirectMessage(validTarget, "hello | cat")).toThrow(
      "shell operators",
    );
  });

  it("rejects message with shell semicolon", () => {
    expect(() => sendDirectMessage(validTarget, "hello ; rm -rf /")).toThrow(
      "shell operators",
    );
  });

  it("rejects message with shell redirect", () => {
    expect(() =>
      sendDirectMessage(validTarget, "hello > /etc/passwd"),
    ).toThrow("shell operators");
  });

  it("rejects empty message", () => {
    expect(() => sendDirectMessage(validTarget, "")).toThrow(
      "non-empty string",
    );
  });

  it("rejects non-string message", () => {
    expect(() => sendDirectMessage(validTarget, 123)).toThrow(
      "non-empty string",
    );
  });

  it("rejects whitespace-only message", () => {
    expect(() => sendDirectMessage(validTarget, "   ")).toThrow(
      "non-empty string",
    );
  });
});

describe("validateTarget (via sendDirectMessage)", () => {
  beforeEach(() => {
    execFileSync.mockClear();
  });

  it("rejects empty target", () => {
    expect(() => sendDirectMessage("", "msg")).toThrow("non-empty string");
  });

  it("rejects target with special characters", () => {
    expect(() => sendDirectMessage("user;rm -rf", "msg")).toThrow(
      "DID format",
    );
  });

  it("accepts valid DID-format target", () => {
    sendDirectMessage("did:iden3:test:123", "hello");
    expect(execFileSync).toHaveBeenCalledWith("openclaw", [
      "message",
      "send",
      "--target",
      "did:iden3:test:123",
      "--message",
      "hello",
    ]);
  });

  it("applies formatter function to message", () => {
    sendDirectMessage("did:iden3:test:123", "hello", (m) => `[${m}]`);
    expect(execFileSync).toHaveBeenCalledWith("openclaw", [
      "message",
      "send",
      "--target",
      "did:iden3:test:123",
      "--message",
      "[hello]",
    ]);
  });
});

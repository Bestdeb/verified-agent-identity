const { ethers } = require("ethers");

jest.mock("@iden3/js-iden3-core", () => {
  return {
    DID: {
      parse: jest.fn((did) => ({ string: () => did })),
      idFromDID: jest.fn(() => ({
        bigInt: () => 12345678901234567890n,
      })),
    },
  };
});

const {
  buildJsonAttestation,
  buildEncodedAttestation,
  computeAttestationHash,
} = require("../../shared/attestation");

const SAMPLE_REQ = {
  recipientDid: "did:iden3:billions:main:2VmAk7fGHQP5FN2jZ8X9Y3K4W6L1M",
  recipientEthAddress: "0x1234567890abcdef1234567890abcdef12345678",
};

describe("buildJsonAttestation", () => {
  it("returns correct structure", () => {
    const result = buildJsonAttestation(SAMPLE_REQ);

    expect(result.schemaId).toBe(
      "0xca354bee6dc5eded165461d15ccb13aceb6f77ebbb1fd3fe45aca686097f2911",
    );
    expect(result.attester).toEqual({
      did: "",
      iden3Id: "0",
      ethereumAddress: "0x0000000000000000000000000000000000000000",
    });
    expect(result.recipient.did).toBe(SAMPLE_REQ.recipientDid);
    expect(result.recipient.ethereumAddress).toBe(
      SAMPLE_REQ.recipientEthAddress,
    );
    expect(result.recipient.iden3Id).toBe("12345678901234567890");
    expect(result.expirationTime).toBe("0");
    expect(result.revocable).toBe(false);
    expect(result.refId).toBe(
      "0x0000000000000000000000000000000000000000000000000000000000000000",
    );
    expect(result.data).toBe("0x");
  });

  it("uses the recipient DID for id extraction", () => {
    const { DID } = require("@iden3/js-iden3-core");
    buildJsonAttestation(SAMPLE_REQ);
    expect(DID.parse).toHaveBeenCalledWith(SAMPLE_REQ.recipientDid);
  });
});

describe("buildEncodedAttestation", () => {
  it("returns a hex-encoded ABI string", () => {
    const result = buildEncodedAttestation(SAMPLE_REQ);
    expect(typeof result).toBe("string");
    expect(result.startsWith("0x")).toBe(true);
    expect(result.length).toBeGreaterThan(10);
  });

  it("produces deterministic output for the same input", () => {
    const r1 = buildEncodedAttestation(SAMPLE_REQ);
    const r2 = buildEncodedAttestation(SAMPLE_REQ);
    expect(r1).toBe(r2);
  });
});

describe("computeAttestationHash", () => {
  it("returns a decimal string", () => {
    const result = computeAttestationHash(SAMPLE_REQ);
    expect(typeof result).toBe("string");
    expect(/^\d+$/.test(result)).toBe(true);
  });

  it("produces deterministic output", () => {
    const h1 = computeAttestationHash(SAMPLE_REQ);
    const h2 = computeAttestationHash(SAMPLE_REQ);
    expect(h1).toBe(h2);
  });

  it("masks the top nibble (leading 4 bits cleared)", () => {
    const result = computeAttestationHash(SAMPLE_REQ);
    const bigResult = BigInt(result);
    const mask = BigInt(
      "0x0FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
    );
    expect(bigResult).toBeLessThanOrEqual(mask);
  });

  it("returns different hashes for different inputs", () => {
    const req2 = {
      recipientDid: "did:iden3:billions:main:different",
      recipientEthAddress: "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd",
    };
    const h1 = computeAttestationHash(SAMPLE_REQ);
    const h2 = computeAttestationHash(req2);
    expect(h1).not.toBe(h2);
  });
});

const { JWSPacker, byteEncoder } = require("@0xpolygonid/js-sdk");
const { getInitializedRuntime } = require("./shared/bootstrap");
const {
  parseArgs,
  formatError,
  outputSuccess,
  validateDid,
} = require("./shared/utils");

const CHALLENGE_TTL_MS = 10 * 60 * 1000; // 10 minutes

async function main() {
  try {
    const args = parseArgs();

    if (!args.did || !args.token) {
      console.error("Error: --did and --token parameters are required");
      console.error(
        "Usage: node scripts/verifySignature.js --did <did> --token <token>",
      );
      process.exit(1);
    }

    validateDid(args.did);

    const { kms, challengeStorage } = await getInitializedRuntime();

    // Get the stored challenge
    const challengeEntry = await challengeStorage.find(args.did);
    if (!challengeEntry) {
      console.error(`Error: No challenge found for DID: ${args.did}`);
      console.error("Generate a challenge first with generateChallenge.js");
      process.exit(1);
    }

    // Check challenge expiration
    const age = Date.now() - new Date(challengeEntry.created_at).getTime();
    if (age > CHALLENGE_TTL_MS) {
      await challengeStorage.delete(args.did);
      console.error(
        "Error: Challenge has expired. Generate a new one with generateChallenge.js",
      );
      process.exit(1);
    }

    // Create DID resolver that fetches from remote resolver
    const resolveDIDDocument = {
      resolve: async (did) => {
        validateDid(did);
        const encodedDid = encodeURIComponent(did);
        const resp = await fetch(
          `https://resolver.privado.id/1.0/identifiers/${encodedDid}`,
        );
        if (!resp.ok) {
          throw new Error(
            `DID resolution failed: HTTP ${resp.status} ${resp.statusText}`,
          );
        }
        const didResolutionRes = await resp.json();
        return didResolutionRes;
      },
    };

    // Create JWS packer and unpack token
    const jws = new JWSPacker(kms, resolveDIDDocument);
    const basicMessage = await jws.unpack(byteEncoder.encode(args.token));

    // Verify the sender
    if (basicMessage.from !== args.did) {
      console.error(
        `Error: Invalid from: expected from ${args.did}, got ${basicMessage.from}`,
      );
      process.exit(1);
    }

    // Verify the challenge matches
    const payload = basicMessage.body;
    if (payload.message !== challengeEntry.challenge) {
      console.error(
        `Error: Invalid signature: challenge mismatch`,
      );
      process.exit(1);
    }

    // Consume the challenge to prevent replay attacks
    await challengeStorage.delete(args.did);

    outputSuccess("Signature verified successfully");
  } catch (error) {
    console.error(formatError(error));
    process.exit(1);
  }
}

main();

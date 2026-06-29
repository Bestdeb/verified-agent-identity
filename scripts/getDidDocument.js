const {
  parseArgs,
  outputSuccess,
  createDidDocument,
  resolveDidEntry,
  runScript,
} = require("./shared/utils");

async function main() {
  const args = parseArgs();
  const entry = await resolveDidEntry(args.did);
  const didDocument = createDidDocument(entry.did, entry.publicKeyHex);

  outputSuccess({
    didDocument,
    did: entry.did,
  });
}

runScript(main);

import { createVerificationPack } from "./verification.js";

const pack = createVerificationPack({
  projectName: "Example Agent Network",
  projectUrl: "https://example.com",
  claim: "The project provides a paid, callable agent service with verifiable delivery.",
  requestedBy: "ProofMesh demo requester",
});

console.log(JSON.stringify(pack, null, 2));

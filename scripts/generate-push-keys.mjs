import { generateKeyPairSync } from "node:crypto";

import {
  existsSync,
  readFileSync,
  appendFileSync
} from "node:fs";

const file = ".dev.vars";

const subject = process.argv[2];

if (!subject?.startsWith("mailto:")) {
  throw new Error("Provide a valid contact email");
}

if (!existsSync(file)) {
  throw new Error(".dev.vars is missing");
}

const existing = readFileSync(file, "utf8");

if (/^VAPID_/m.test(existing)) {
  throw new Error(
    "VAPID configuration already exists"
  );
}

const { publicKey, privateKey } =
  generateKeyPairSync("ec", {
    namedCurve: "prime256v1"
  });

const pub = publicKey.export({
  format: "jwk"
});

const priv = privateKey.export({
  format: "jwk"
});

const publicValue = Buffer.concat([
  Buffer.from([0x04]),
  Buffer.from(pub.x, "base64url"),
  Buffer.from(pub.y, "base64url")
]).toString("base64url");

appendFileSync(
  file,
  [
    "",
    `VAPID_SUBJECT=${subject}`,
    `VAPID_PUBLIC_KEY=${publicValue}`,
    `VAPID_PRIVATE_KEY=${priv.d}`,
    ""
  ].join("\n")
);

console.log(
  "VAPID keys generated and saved securely to .dev.vars"
);
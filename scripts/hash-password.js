// Makes a password hash for DASHBOARD_USERS / ADMIN_USERS.
//   node scripts/hash-password.js client@acme.com
// It asks for the password (not shown, not saved in shell history) and prints the line to add.
const readline = require("readline");
const crypto = require("crypto");
const { hashPassword } = require("../lib/auth");

const email = (process.argv[2] || "").trim().toLowerCase();
if (!email || !email.includes("@")) {
  console.log("Usage: node scripts/hash-password.js <email>");
  process.exit(1);
}

function ask(q) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => { if (s.includes(q)) rl.output.write(s); }; // hide typing
    rl.question(q, (a) => { rl.close(); process.stdout.write("\n"); resolve(a); });
  });
}

(async () => {
  let pw = process.env.PASSWORD || (await ask("Password (at least 10 characters): "));
  if (!pw) { pw = crypto.randomBytes(9).toString("base64url"); console.log(`Generated password: ${pw}  (send it to the user privately)`); }
  if (pw.length < 10) { console.log("Too short: use at least 10 characters."); process.exit(1); }
  console.log("\nAdd this to DASHBOARD_USERS (clients) or ADMIN_USERS (you). Separate several users with commas:\n");
  console.log(`${email}:${hashPassword(pw)}`);
  console.log("\nAlso set SESSION_SECRET once per dashboard, for example:\n");
  console.log(`SESSION_SECRET=${crypto.randomBytes(32).toString("hex")}`);
})();

// The settings that are wrong rather than missing.
//
// EMAIL_DRIVER defaults to "console", which prints mail to the terminal
// instead of sending it. In production that is not a degraded service: no
// verification, no password reset, no order confirmation and no payout
// confirmation ever leaves the building, while every route answers as
// though one had. render.yaml sets it; any other deployment inherits the
// default and looks perfectly healthy.
//
// The real protection is in the routes, which refuse to hand out dev
// codes and confirm links in production whatever this says, and that is
// tested where it lives. This covers the part that tells somebody.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.NODE_ENV = "test";
// Required by the schema, and only as a string: config.js validates it and
// nothing here imports db/client.js, which is what would actually open a
// database. So this file needs none of the PGlite teardown the others do,
// and no directory is created on disk.
process.env.DATABASE_URL = process.env.DATABASE_URL ?? "pglite://.pglite-config-test-never-opened";
const {
  config,
  consoleEmailInProduction,
  devValuesAllowed,
  missingInProduction,
  nodeEnvWasSet,
  SILENTLY_IMPORTANT,
} = await import("../src/config.js");

const pretending = async (values, run) => {
  const held = {};
  for (const [key, value] of Object.entries(values)) {
    held[key] = config[key];
    config[key] = value;
  }
  try {
    await run();
  } finally {
    Object.assign(config, held);
  }
};

test("a console driver in production is something we say out loud", async () => {
  await pretending({ NODE_ENV: "production", EMAIL_DRIVER: "console" }, () => {
    assert.equal(consoleEmailInProduction(), true);
  });
});

test("and is fine everywhere else, which is where it is meant to be", async () => {
  await pretending({ NODE_ENV: "development", EMAIL_DRIVER: "console" }, () => {
    assert.equal(consoleEmailInProduction(), false);
  });
  await pretending({ NODE_ENV: "test", EMAIL_DRIVER: "console" }, () => {
    assert.equal(consoleEmailInProduction(), false);
  });
});

test("a production deployment that sends real mail has nothing to answer for", async () => {
  await pretending({ NODE_ENV: "production", EMAIL_DRIVER: "resend" }, () => {
    assert.equal(consoleEmailInProduction(), false);
  });
});

// The gate on development-only values, and the hole it was opened to close.
//
// Two routes hand a value straight back in a response that normally only
// reaches somebody's inbox: the sign-in code in routes/auth.js and the
// payout confirm link in routes/payouts.js. The confirm link is the whole
// of the protection on moving where a creator's money goes, so a session
// that can read it can move the money without ever opening the mailbox the
// design rests on.
//
// The first version asked "is NODE_ENV not production". An unset NODE_ENV
// answers yes to that, because of the default in the schema, so a host
// handed a database and nothing else opened both gates. The rule now needs
// three positive statements, and silence is not one of them.
test("an unset NODE_ENV does not open the development-only values", async () => {
  const held = process.env.NODE_ENV;
  try {
    delete process.env.NODE_ENV;
    assert.equal(nodeEnvWasSet(), false);
    await pretending({ NODE_ENV: "development", EMAIL_DRIVER: "console" }, () => {
      assert.equal(
        devValuesAllowed(),
        false,
        "a deployment that sets no NODE_ENV must not be handed sign-in codes"
      );
    });
  } finally {
    process.env.NODE_ENV = held;
  }
});

test("an empty NODE_ENV is as good as unset", async () => {
  const held = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = "   ";
    assert.equal(nodeEnvWasSet(), false);
    await pretending({ NODE_ENV: "development", EMAIL_DRIVER: "console" }, () => {
      assert.equal(devValuesAllowed(), false);
    });
  } finally {
    process.env.NODE_ENV = held;
  }
});

test("a development machine that says so is handed them", async () => {
  assert.equal(nodeEnvWasSet(), true, "this suite sets NODE_ENV itself");
  await pretending({ NODE_ENV: "development", EMAIL_DRIVER: "console" }, () => {
    assert.equal(devValuesAllowed(), true);
  });
});

test("production never is, whatever the driver says", async () => {
  for (const driver of ["console", "resend"]) {
    await pretending({ NODE_ENV: "production", EMAIL_DRIVER: driver }, () => {
      assert.equal(devValuesAllowed(), false, `driver ${driver}`);
    });
  }
});

test("nor is a machine actually sending mail, since the value went to the inbox", async () => {
  await pretending({ NODE_ENV: "development", EMAIL_DRIVER: "resend" }, () => {
    assert.equal(devValuesAllowed(), false);
  });
});

// The existing list, which asks a different question: not "is this value
// wrong" but "is it there at all".
test("a laptop is not nagged about settings only production needs", () => {
  const names = SILENTLY_IMPORTANT.map(([name]) => name);
  assert.ok(names.includes("RESEND_WEBHOOK_SECRET"));
  assert.ok(names.includes("API_PUBLIC_URL"));
  assert.deepEqual(missingInProduction(), [], "nothing is said outside production");
});

// And what a production boot actually prints.
//
// In its own process, because missingInProduction reads an isProduction
// that config.js works out once at import: setting NODE_ENV afterwards
// changes nothing, so asking the question in this process would only ever
// get the answer this process booted with. A subprocess is also the
// honest test, since what is being checked is what a real boot says.
test("a production boot says what is missing and what is misconfigured", async () => {
  const { spawnSync } = await import("node:child_process");

  // spawnSync, not execFileSync: console.warn writes to stderr, and
  // execFileSync hands back only stdout, so the first version of this
  // test compared the warnings against an empty string and failed.
  const ran = spawnSync(
    process.execPath,
    ["-e", "import('./src/config.js').then(() => process.exit(0))"],
    {
      cwd: new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"),
      encoding: "utf8",
      env: {
        ...process.env,
        NODE_ENV: "production",
        DATABASE_URL: "postgres://nobody@nowhere/none",
        SESSION_SECRET: "x".repeat(40),
        EMAIL_DRIVER: "console",
        RESEND_WEBHOOK_SECRET: "",
        API_PUBLIC_URL: "",
      },
    }
  );

  assert.equal(ran.status, 0, `config.js would not load: ${ran.stderr}`);

  const all = `${ran.stdout ?? ""}${ran.stderr ?? ""}`;
  assert.match(all, /RESEND_WEBHOOK_SECRET is not set/, "the webhook secret");
  assert.match(all, /API_PUBLIC_URL is not set/, "the public address");
  assert.match(all, /unsubscribe link/i, "and what that one costs");

  // The new one: present, and wrong.
  assert.match(all, /EMAIL_DRIVER is "console" in production/, "the driver");
  assert.match(all, /no email is being sent/, "said in words anybody can act on");
});

// Each one has to say what breaks, or the warning is just a name.
test("every warning says what goes wrong without it", () => {
  for (const [name, consequence] of SILENTLY_IMPORTANT) {
    assert.ok(consequence && consequence.length > 20, `${name} has no consequence written`);
  }
});

// API_PUBLIC_URL builds the unsubscribe link, and an unset one used to put
// the word "undefined" in front of it. Whoever reads this warning should
// learn the whole of what it costs, not only the keep-awake half.
test("the API_PUBLIC_URL warning mentions the unsubscribe link", () => {
  const [, consequence] = SILENTLY_IMPORTANT.find(([name]) => name === "API_PUBLIC_URL");
  assert.match(consequence, /unsubscribe/i);
});

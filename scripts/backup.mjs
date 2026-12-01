// Read-only backup of a hosted Supabase project: database archive plus product
// photos, followed by a restore check of the business schema in a temporary
// container. Needs Node and Docker. See docs/BACKUP_RESTORE.md.
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { pipeline } from "node:stream/promises";

const env = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name}`);
  return value;
};
env("BACKUP_DATABASE_URL");
const storageOrigin = new URL(env("BACKUP_SUPABASE_URL")).origin;
const serviceKey = env("BACKUP_SERVICE_ROLE_KEY");
const image = process.env.BACKUP_PG_IMAGE || "postgres:17-alpine";
const root = resolve(
  process.env.BACKUP_DIR ||
    join(process.env.LOCALAPPDATA || homedir(), "Mizan", "backups"),
);
const caCert = process.env.BACKUP_CA_CERT;
const bucket = "product-photos";

async function docker(args, { output, quiet } = {}) {
  const child = spawn("docker", args, {
    stdio: ["ignore", "pipe", quiet ? "ignore" : "inherit"],
  });
  const exit = new Promise((done, fail) => {
    child.on("error", fail);
    child.on("close", done);
  });
  let text = "";
  if (output) await pipeline(child.stdout, createWriteStream(output));
  else
    for await (const chunk of child.stdout.setEncoding("utf8")) text += chunk;
  const code = await exit;
  if (code !== 0) throw new Error(`docker ${args[0]} failed with code ${code}`);
  return text;
}

// The connection string is passed by variable name so that it does not appear
// in the process arguments.
function client(command, options) {
  return docker(
    [
      "run",
      "--rm",
      "-e",
      "BACKUP_DATABASE_URL",
      ...(caCert
        ? ["-v", `${resolve(caCert)}:/ca.crt:ro`, "-e", "PGSSLROOTCERT=/ca.crt"]
        : []),
      image,
      "sh",
      "-c",
      command,
    ],
    options,
  );
}

async function sha256(path) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}

function lines(text) {
  return text.split("\n").filter((line) => line.trim());
}

async function downloadPhoto(key, directory) {
  const target = resolve(directory, key);
  if (!target.startsWith(directory + sep))
    throw new Error("Unsafe photo object key");
  const response = await fetch(
    `${storageOrigin}/storage/v1/object/${bucket}/` +
      key.split("/").map(encodeURIComponent).join("/"),
    {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      redirect: "error",
      signal: AbortSignal.timeout(60_000),
    },
  );
  if (!response.ok)
    throw new Error(`Photo download failed with HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, bytes);
  return {
    key,
    size: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}

async function checkRestore(archive) {
  const name = `mizan-restore-check-${randomUUID().slice(0, 8)}`;
  await docker([
    "run",
    "-d",
    "--name",
    name,
    "--network",
    "none",
    "-e",
    "POSTGRES_HOST_AUTH_METHOD=trust",
    image,
  ]);
  try {
    const exec = (args, options) => docker(["exec", name, ...args], options);
    // A TCP check skips the temporary socket-only server used during startup.
    for (let attempt = 0; ; attempt++) {
      try {
        await exec(["pg_isready", "-h", "127.0.0.1", "-U", "postgres"], {
          quiet: true,
        });
        break;
      } catch (error) {
        if (attempt === 60) throw error;
        await new Promise((done) => setTimeout(done, 1000));
      }
    }
    await docker(["cp", archive, `${name}:/tmp/backup.dump`]);
    const query = (sql) =>
      exec([
        "psql",
        "-U",
        "postgres",
        "-d",
        "postgres",
        "-v",
        "ON_ERROR_STOP=1",
        "-At",
        "-c",
        sql,
      ]);
    await query("CREATE SCHEMA mizan");
    await exec([
      "pg_restore",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "--schema=mizan",
      "--no-owner",
      "--no-acl",
      "--exit-on-error",
      "/tmp/backup.dump",
    ]);
    const tables = lines(
      await query(
        "SELECT tablename FROM pg_tables WHERE schemaname = 'mizan' ORDER BY 1",
      ),
    );
    if (!tables.includes("Product"))
      throw new Error("The restored archive has no business tables");
    const counts = {};
    for (const table of tables)
      counts[table] = Number(
        await query(`SELECT count(*) FROM mizan."${table}"`),
      );
    const photoKeys = lines(
      await query(
        'SELECT to_json("photoObjectKey") FROM mizan."Product" WHERE "photoObjectKey" IS NOT NULL',
      ),
    ).map((line) => JSON.parse(line));
    return { counts, photoKeys };
  } finally {
    await docker(["rm", "-f", "-v", name]);
  }
}

const startedAt = new Date();
const stamp = startedAt.toISOString().replace(/[:.]/g, "-");
const partial = join(root, `${stamp}.partial`);
const photoDirectory = join(partial, bucket);
await mkdir(photoDirectory, { recursive: true });

console.log("Creating the database archive");
const archive = join(partial, "database.dump");
await client(
  'pg_dump "$BACKUP_DATABASE_URL" --format=custom --no-owner --no-acl --schema=mizan --schema=auth --schema=storage',
  { output: archive },
);

console.log("Downloading product photos");
const keys = lines(
  await client(
    `psql "$BACKUP_DATABASE_URL" -v ON_ERROR_STOP=1 -At -c "SELECT to_json(name) FROM storage.objects WHERE bucket_id = '${bucket}' ORDER BY name"`,
  ),
).map((line) => JSON.parse(line));
const photos = [];
for (const key of keys) photos.push(await downloadPhoto(key, photoDirectory));

console.log("Checking that the business schema restores");
const restored = await checkRestore(archive);
const downloaded = new Set(photos.map((photo) => photo.key));
const missing = restored.photoKeys.filter((key) => !downloaded.has(key));
if (missing.length)
  throw new Error(
    `${missing.length} product photos in the archive were not downloaded`,
  );

await writeFile(
  join(partial, "manifest.json"),
  JSON.stringify(
    {
      startedAt: startedAt.toISOString(),
      finishedAt: new Date().toISOString(),
      archiveSha256: await sha256(archive),
      restoreCheck: "mizan schema only; auth and storage were not restored",
      tableCounts: restored.counts,
      productPhotos: restored.photoKeys.length,
      photos,
    },
    null,
    2,
  ),
);
const finished = join(root, stamp);
await rename(partial, finished);
console.log(`Backup complete: ${finished}`);
console.log(
  `${restored.counts.Product} products, ${restored.counts.Sale} sales, ${photos.length} photo files`,
);

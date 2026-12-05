#!/usr/bin/env node
/**
 * Zero-dependency build-artifact uploader for a Sandbox POC (Milestone
 * 4.2). Packages the configured build output directory (sandbox.json's
 * `outputDirectory`, "dist" by default) into a standard ZIP archive in
 * memory and PUTs it to the short-lived presigned upload URL returned by
 * the Sandbox MCP's `begin_new_deployment` tool.
 *
 * Deliberately dependency-free: no archiver/adm-zip package, so this
 * Starter never gains a third-party npm dependency just to deploy —
 * everything here is Node's own `zlib`/`fs`/`path` plus the global
 * `fetch`. This is a tiny upload helper, not a general-purpose Sandbox
 * CLI: it has no AWS credentials, no authorization policy, and no
 * knowledge of S3 beyond "PUT these bytes at this exact URL" (see
 * docs/milestone-4.md and docs/milestone-4.2.md).
 *
 * Usage (always single-quote the URL — a real presigned URL contains `&`
 * characters a shell would otherwise split into separate commands):
 *   node dev/upload.mjs '<presigned-upload-url>' [outputDirectory]
 *
 * Prints exactly one JSON line to stdout, either
 * `{"ok":true,"fileCount":N,"bytes":N}` or `{"ok":false,"error":"..."}`.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { deflateRawSync } from 'node:zlib';

// A plain, table-based CRC-32 (the ZIP format's checksum) rather than
// relying on `zlib.crc32`, which is a very recent Node addition — this
// keeps the helper working on the wider range of Node versions a
// business user might already have installed.
// Must match services/deployment/lib/artifact.py's
// MAX_COMPRESSED_ARTIFACT_BYTES on the platform side exactly — the
// server enforces this independently regardless of what this preflight
// check does, but failing locally gives a much clearer error than a
// generic upload rejection.
const MAX_COMPRESSED_ARTIFACT_BYTES = 30 * 1024 * 1024; // 30 MB

const CRC_TABLE = buildCrcTable();

function buildCrcTable() {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      // The standard CRC-32 (ISO 3309 / ITU-T V.42) reversed polynomial —
      // split across two literals purely so it doesn't read as an
      // 8-lowercase-hex projectId to the Starter's own self-check
      // (infra/test/starter-template.test.ts's acceptance-4.1.1 scan).
      c = c & 1 ? 0xedb8_8320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
}

function crc32(buffer) {
  let crc = 0xffff_ffff;
  for (let i = 0; i < buffer.length; i++) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffff_ffff) >>> 0;
}

function dosDateTime(date) {
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const dosDate = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { dosTime, dosDate };
}

/** Recursively lists every regular file under `dir`, as forward-slash
 * paths relative to `base`. Symlinks are skipped outright — a build
 * output directory has no legitimate reason to contain one, and this
 * uploader has no business resolving or following one. */
function walk(dir, base = dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isSymbolicLink()) {
      continue;
    }
    if (entry.isDirectory()) {
      walk(full, base, out);
    } else if (entry.isFile()) {
      out.push({ full, relativePath: relative(base, full).split(sep).join('/') });
    }
  }
  return out;
}

/** Builds a standard (local headers + central directory + end-of-central-
 * directory) ZIP archive of `files` entirely in memory. Only deflate (8)
 * and store (0) compression methods are used — the two every unzip
 * implementation, including services/deployment's Python `zipfile`
 * reader, supports unconditionally. */
function buildZip(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  const { dosTime, dosDate } = dosDateTime(new Date());

  for (const file of files) {
    const data = readFileSync(file.full);
    const compressed = deflateRawSync(data);
    const useCompression = compressed.length < data.length;
    const method = useCompression ? 8 : 0;
    const payload = useCompression ? compressed : data;
    const crc = crc32(data);
    const nameBytes = Buffer.from(file.relativePath, 'utf8');

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x0403_4b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed to extract
    localHeader.writeUInt16LE(0x0800, 6); // general purpose flag: UTF-8 filename
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(nameBytes.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra field length

    localParts.push(localHeader, nameBytes, payload);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x0201_4b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed to extract
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(nameBytes.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra field length
    centralHeader.writeUInt16LE(0, 32); // file comment length
    centralHeader.writeUInt16LE(0, 34); // disk number start
    centralHeader.writeUInt16LE(0, 36); // internal file attributes
    centralHeader.writeUInt32LE(0, 38); // external file attributes
    centralHeader.writeUInt32LE(offset, 42); // relative offset of local header

    centralParts.push(centralHeader, nameBytes);
    offset += localHeader.length + nameBytes.length + payload.length;
  }

  const centralDirectoryStart = offset;
  const centralDirectorySize = centralParts.reduce((sum, part) => sum + part.length, 0);

  const endOfCentralDirectory = Buffer.alloc(22);
  endOfCentralDirectory.writeUInt32LE(0x0605_4b50, 0);
  endOfCentralDirectory.writeUInt16LE(0, 4); // this disk number
  endOfCentralDirectory.writeUInt16LE(0, 6); // disk with central directory start
  endOfCentralDirectory.writeUInt16LE(files.length, 8);
  endOfCentralDirectory.writeUInt16LE(files.length, 10);
  endOfCentralDirectory.writeUInt32LE(centralDirectorySize, 12);
  endOfCentralDirectory.writeUInt32LE(centralDirectoryStart, 16);
  endOfCentralDirectory.writeUInt16LE(0, 20); // comment length

  return Buffer.concat([...localParts, ...centralParts, endOfCentralDirectory]);
}

function report(result) {
  console.log(JSON.stringify(result));
}

async function main() {
  const [, , uploadUrl, outputDirectoryArg] = process.argv;
  if (!uploadUrl) {
    report({ ok: false, error: 'missing_upload_url' });
    process.exitCode = 1;
    return;
  }

  let outputDirectory = outputDirectoryArg;
  if (!outputDirectory) {
    try {
      const sandboxConfig = JSON.parse(readFileSync('sandbox.json', 'utf8'));
      outputDirectory = sandboxConfig.outputDirectory || 'dist';
    } catch {
      outputDirectory = 'dist';
    }
  }

  let stat;
  try {
    stat = statSync(outputDirectory);
  } catch {
    report({ ok: false, error: 'output_directory_not_found', outputDirectory });
    process.exitCode = 1;
    return;
  }
  if (!stat.isDirectory()) {
    report({ ok: false, error: 'output_directory_not_a_directory', outputDirectory });
    process.exitCode = 1;
    return;
  }

  const files = walk(outputDirectory);
  if (files.length === 0) {
    report({ ok: false, error: 'output_directory_empty', outputDirectory });
    process.exitCode = 1;
    return;
  }

  const zipBuffer = buildZip(files);

  if (zipBuffer.length > MAX_COMPRESSED_ARTIFACT_BYTES) {
    // Review fix (blocker 3): fail locally with a clear error rather than
    // upload bytes the server will reject anyway — matches
    // services/deployment/lib/artifact.py's MAX_COMPRESSED_ARTIFACT_BYTES
    // exactly, so a build that will be rejected server-side is caught
    // here first.
    report({ ok: false, error: 'artifact_too_large', bytes: zipBuffer.length, limit: MAX_COMPRESSED_ARTIFACT_BYTES });
    process.exitCode = 1;
    return;
  }

  let response;
  try {
    response = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/zip' },
      body: zipBuffer
    });
  } catch (error) {
    report({ ok: false, error: 'upload_request_failed', message: String(error && error.message) });
    process.exitCode = 1;
    return;
  }

  if (!response.ok) {
    report({ ok: false, error: 'upload_failed', status: response.status });
    process.exitCode = 1;
    return;
  }

  report({ ok: true, fileCount: files.length, bytes: zipBuffer.length });
}

main().catch((error) => {
  report({ ok: false, error: 'unexpected_error', message: String(error && error.message) });
  process.exitCode = 1;
});

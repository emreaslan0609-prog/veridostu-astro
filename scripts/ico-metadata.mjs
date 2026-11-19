// ICO directories may list the smallest image first. Match the capture CLI's
// largest-area selection, while rejecting truncated directories and payloads.
export function inspectIcoDimensions(bytes) {
  if (bytes.length < 6 || bytes.readUInt16LE(0) !== 0 || bytes.readUInt16LE(2) !== 1) return undefined;
  const count = bytes.readUInt16LE(4);
  const directoryEnd = 6 + count * 16;
  if (!count || count > 256 || bytes.length < directoryEnd) return undefined;
  let largest;
  for (let i = 0; i < count; i++) {
    const offset = 6 + i * 16;
    const size = bytes.readUInt32LE(offset + 8);
    const start = bytes.readUInt32LE(offset + 12);
    if (size < 8 || start < directoryEnd || start + size > bytes.length) return undefined;
    const width = bytes[offset] || 256;
    const height = bytes[offset + 1] || 256;
    if (!largest || width * height > largest.width * largest.height) largest = { width, height };
  }
  return largest;
}

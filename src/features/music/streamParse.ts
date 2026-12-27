/**
 * Pulls complete song objects out of a JSON answer that is still arriving:
 * `{"songs":[{...},{...},{"title":"Hal` → the first two objects.
 * Feed it the growing text; it only scans what is new.
 */
export function createSongStreamParser() {
  let text = '';
  let pos = 0;
  let depth = 0;
  let inString = false;
  let escaped = false;
  let objStart = -1;
  const found: unknown[] = [];

  function reset() {
    text = '';
    pos = 0;
    depth = 0;
    inString = false;
    escaped = false;
    objStart = -1;
    found.length = 0;
  }

  /** Returns the objects completed since the last call. */
  return function feed(snapshot: string): unknown[] {
    // A new attempt (retry) starts from scratch.
    if (!snapshot.startsWith(text)) reset();
    text = snapshot;
    const before = found.length;
    for (; pos < text.length; pos++) {
      const c = text[pos];
      if (inString) {
        if (escaped) escaped = false;
        else if (c === '\\') escaped = true;
        else if (c === '"') inString = false;
        continue;
      }
      if (c === '"') inString = true;
      else if (c === '{' || c === '[') {
        depth++;
        // depth 1 = {"songs": , 2 = [ , 3 = one song object
        if (c === '{' && depth === 3) objStart = pos;
      } else if (c === '}' || c === ']') {
        if (c === '}' && depth === 3 && objStart >= 0) {
          try {
            found.push(JSON.parse(text.slice(objStart, pos + 1)));
          } catch {
            /* ignore – the final answer is parsed again in full */
          }
          objStart = -1;
        }
        depth--;
      }
    }
    return found.slice(before);
  };
}

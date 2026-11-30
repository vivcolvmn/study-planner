// Models sometimes wrap JSON in a code fence or add a sentence around it.
export function parseJsonReply(text) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced ? fenced[1] : trimmed;
  try {
    return JSON.parse(candidate);
  } catch { /* try to find the object inside the text */ }
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(candidate.slice(start, end + 1));
    } catch { /* fall through */ }
  }
  throw new SyntaxError('The reply was not valid JSON.');
}
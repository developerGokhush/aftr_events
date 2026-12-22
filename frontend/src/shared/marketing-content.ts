export function campaignDetails(details: string) {
  const match = /^Result:[ \t]*([^\r\n]+)(?:\r?\n|$)/i.exec(details);
  return match ? { result: match[1].trim(), notes: details.slice(match[0].length).trim() } : { result: "", notes: details };
}

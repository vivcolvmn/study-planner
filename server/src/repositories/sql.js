// Builds "col = $n" pairs for a partial update. Column names come from a
// fixed map in our code, never from user input, so this is injection-safe.
export function buildSet(patch, columnMap, firstParam) {
  const sets = [];
  const values = [];
  for (const [key, column] of Object.entries(columnMap)) {
    if (patch[key] !== undefined) {
      values.push(patch[key]);
      sets.push(`${column} = $${firstParam + values.length - 1}`);
    }
  }
  return { sets, values };
}

// Subjects that belong to the signed-in learner. Parameter $2 must be the user id.
export const OWNED_SUBJECT_IDS = `(SELECT s.id FROM subjects s
  JOIN plans p ON p.id = s.plan_id WHERE p.user_id = $2)`;
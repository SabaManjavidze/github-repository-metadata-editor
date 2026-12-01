export function parseTopics(value: string): string[] {
  const seen = new Set<string>();
  const topics: string[] = [];

  for (const rawTopic of value.split(/[,\n]/)) {
    const topic = rawTopic.trim();
    const key = topic.toLowerCase();
    if (topic && !seen.has(key)) {
      seen.add(key);
      topics.push(topic);
    }
  }

  return topics;
}

export function validateTopics(topics: string[]): string | null {
  if (topics.length > 20) {
    return "GitHub allows up to 20 topics per repository.";
  }

  const invalidTopic = topics.find(
    (topic) => topic.length > 50 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(topic)
  );
  if (invalidTopic) {
    return `“${invalidTopic}” is not a valid topic. Use lowercase letters, numbers, and hyphens.`;
  }

  return null;
}

/**
 * Utilitário para parsing de menções (@usuário) em texto.
 */

export interface Mention {
  username: string;
  startIndex: number;
  endIndex: number;
}

export function parseMentions(text: string): Mention[] {
  const regex = /@(\w+)/g;
  const mentions: Mention[] = [];
  let match;
  while ((match = regex.exec(text)) !== null) {
    mentions.push({
      username: match[1],
      startIndex: match.index,
      endIndex: match.index + match[0].length,
    });
  }
  return mentions;
}

export function highlightMentions(text: string): string {
  return text.replace(/@(\w+)/g, '<span class="text-primary font-medium">@$1</span>');
}

export function getMentionedUsernames(text: string): string[] {
  const mentions = parseMentions(text);
  return [...new Set(mentions.map((m) => m.username))];
}
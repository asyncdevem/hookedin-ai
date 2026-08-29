import { applyUnicodeFormat } from './unicode-formatter';

export interface FormattingOptions {
  addEmojis?: boolean;
  addHashtags?: boolean;
  addCTA?: boolean;
  lineSpacing?: 'normal' | 'wide';
}

/**
 * Convert markdown syntax to Unicode formatting for LinkedIn
 */
function convertMarkdownToUnicode(text: string): string {
  let formatted = text;

  // Convert **bold** to Unicode bold (do this first to avoid conflicts with single *)
  formatted = formatted.replace(/\*\*([^*]+?)\*\*/g, (_, content) => {
    return applyUnicodeFormat(content, 'bold');
  });

  // Convert __underline__ to Unicode underline (double underscore)
  formatted = formatted.replace(/__([^_]+?)__/g, (_, content) => {
    return applyUnicodeFormat(content, 'underline');
  });

  // Convert ~~strikethrough~~ to Unicode strikethrough
  formatted = formatted.replace(/~~([^~]+?)~~/g, (_, content) => {
    return applyUnicodeFormat(content, 'strikethrough');
  });

  // Convert `code` to Unicode monospace
  formatted = formatted.replace(/`([^`]+?)`/g, (_, content) => {
    return applyUnicodeFormat(content, 'monospace');
  });

  // Convert *italic* to Unicode italic (single asterisk, after bold is processed)
  // This simpler pattern works after bold has been converted
  formatted = formatted.replace(/\*([^*]+?)\*/g, (_, content) => {
    return applyUnicodeFormat(content, 'italic');
  });

  // Clean up any remaining markdown characters that weren't part of formatting
  // Remove standalone asterisks that are not part of words
  formatted = formatted.replace(/\*+/g, '');
  
  // Remove standalone underscores that are not part of words
  formatted = formatted.replace(/_{2,}/g, '');
  
  // Remove standalone tildes
  formatted = formatted.replace(/~+/g, '');
  
  // Remove standalone backticks
  formatted = formatted.replace(/`+/g, '');

  return formatted;
}

export function formatForLinkedIn(
  rawContent: string,
  options: FormattingOptions = {}
): string {
  const {
    addEmojis = true,
    addHashtags = true,
    addCTA = true,
    lineSpacing = 'normal',
  } = options;

  let formatted = rawContent.trim();

  // Convert markdown syntax to Unicode formatting
  formatted = convertMarkdownToUnicode(formatted);

  // Ensure strong hook in first 2 lines
  const lines = formatted.split('\n').filter(line => line.trim());
  
  // Add line breaks every 1-2 sentences for readability
  formatted = lines.map(line => {
    const sentences = line.match(/[^.!?]+[.!?]+/g) || [line];
    if (sentences.length > 2) {
      return sentences.reduce((acc, sentence, idx) => {
        if (idx > 0 && idx % 2 === 0) {
          return acc + '\n\n' + sentence.trim();
        }
        return acc + ' ' + sentence.trim();
      }, '').trim();
    }
    return line;
  }).join('\n\n');

  // Apply line spacing
  if (lineSpacing === 'wide') {
    formatted = formatted.replace(/\n\n/g, '\n\n\n');
  }

  // Normalize bullet points
  formatted = formatted.replace(/^[•\-\*]\s/gm, '→ ');

  // Extract and move hashtags to end
  const hashtagRegex = /#\w+/g;
  const hashtags = formatted.match(hashtagRegex) || [];
  formatted = formatted.replace(hashtagRegex, '').trim();

  // Add CTA if requested
  if (addCTA && !formatted.toLowerCase().includes('comment') && !formatted.toLowerCase().includes('share')) {
    formatted += '\n\n---\n\nWhat do you think? Drop a comment below. 👇';
  }

  // Add hashtags at end (limit to 5)
  if (addHashtags && hashtags.length > 0) {
    const uniqueHashtags = [...new Set(hashtags)].slice(0, 5);
    formatted += '\n\n' + uniqueHashtags.join(' ');
  }

  return formatted;
}


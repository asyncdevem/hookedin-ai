package digital.zeppelinlabs.hookedin.util

/**
 * Exact Kotlin port of HookedIn's lib/formatting-engine.ts.
 */
data class FormattingOptions(
    val addHashtags: Boolean = true,
    val addCTA: Boolean = true,
    val wideSpacing: Boolean = false
)

object FormattingEngine {

    private val boldRegex = Regex("""\*\*([^*]+?)\*\*""")
    private val underlineRegex = Regex("""__([^_]+?)__""")
    private val strikeRegex = Regex("""~~([^~]+?)~~""")
    private val monoRegex = Regex("""`([^`]+?)`""")
    private val italicRegex = Regex("""\*([^*]+?)\*""")
    private val orphanAsterisks = Regex("""\*+""")
    private val orphanUnderscores = Regex("""_{2,}""")
    private val orphanTildes = Regex("""~+""")
    private val orphanBackticks = Regex("""`+""")
    private val sentenceRegex = Regex("""[^.!?]+[.!?]+""")
    private val bulletRegex = Regex("""^[•\-*]\s""", RegexOption.MULTILINE)
    private val hashtagRegex = Regex("""#\w+""")

    fun convertMarkdownToUnicode(text: String): String {
        var formatted = text
        formatted = boldRegex.replace(formatted) { m ->
            UnicodeFormatter.applyUnicodeFormat(m.groupValues[1], FormatStyle.BOLD)
        }
        formatted = underlineRegex.replace(formatted) { m ->
            UnicodeFormatter.applyUnicodeFormat(m.groupValues[1], FormatStyle.UNDERLINE)
        }
        formatted = strikeRegex.replace(formatted) { m ->
            UnicodeFormatter.applyUnicodeFormat(m.groupValues[1], FormatStyle.STRIKETHROUGH)
        }
        formatted = monoRegex.replace(formatted) { m ->
            UnicodeFormatter.applyUnicodeFormat(m.groupValues[1], FormatStyle.MONOSPACE)
        }
        formatted = italicRegex.replace(formatted) { m ->
            UnicodeFormatter.applyUnicodeFormat(m.groupValues[1], FormatStyle.ITALIC)
        }
        formatted = orphanAsterisks.replace(formatted, "")
        formatted = orphanUnderscores.replace(formatted, "")
        formatted = orphanTildes.replace(formatted, "")
        formatted = orphanBackticks.replace(formatted, "")
        return formatted
    }

    fun formatForLinkedIn(
        rawContent: String,
        options: FormattingOptions = FormattingOptions()
    ): String {
        var formatted = rawContent.trim()
        if (formatted.isEmpty()) return ""

        // Convert markdown syntax to Unicode formatting
        formatted = convertMarkdownToUnicode(formatted)

        // Split paragraphs every 1-2 sentences for mobile readability
        val lines = formatted.split('\n').filter { it.trim().isNotEmpty() }
        formatted = lines.joinToString("\n\n") { line ->
            val trimmedLine = line.trim()
            val sentences = sentenceRegex.findAll(trimmedLine).map { it.value }.toList()
            if (sentences.size > 2) {
                buildString {
                    sentences.forEachIndexed { idx, sentence ->
                        if (idx > 0 && idx % 2 == 0) {
                            append("\n\n")
                            append(sentence.trim())
                        } else {
                            if (idx > 0) append(' ')
                            append(sentence.trim())
                        }
                    }
                }.trim()
            } else {
                trimmedLine
            }
        }

        // Apply wide spacing if requested
        if (options.wideSpacing) {
            formatted = formatted.replace("\n\n", "\n\n\n")
        }

        // Normalize bullet points
        formatted = bulletRegex.replace(formatted, "→ ")

        // Extract and move up to 5 hashtags to the end
        val hashtags = hashtagRegex.findAll(formatted).map { it.value }.toList()
        formatted = hashtagRegex.replace(formatted, "").trim()

        // Append CTA if requested and not already present
        val lower = formatted.lowercase()
        if (options.addCTA && !lower.contains("comment") && !lower.contains("share")) {
            formatted += "\n\n---\n\nWhat do you think? Drop a comment below. 👇"
        }

        // Append unique hashtags (limit 5)
        if (options.addHashtags && hashtags.isNotEmpty()) {
            val unique = hashtags.distinct().take(5)
            formatted += "\n\n" + unique.joinToString(" ")
        }

        return formatted
    }
}

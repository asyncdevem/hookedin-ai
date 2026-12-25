package digital.zeppelinlabs.hookedin.util

/**
 * Exact Kotlin port of HookedIn's lib/unicode-formatter.ts.
 * Uses Unicode code points so surrogate-pair mathematical alphanumeric symbols
 * are transformed and selected cleanly without splitting surrogates.
 */
enum class FormatStyle(
    val id: String,
    val label: String,
    val previewGlyph: String
) {
    BOLD("bold", "Bold", "𝗕"),
    ITALIC("italic", "Italic", "𝘐"),
    BOLD_ITALIC("bold-italic", "Bold Italic", "𝘽"),
    MONOSPACE("monospace", "Mono", "𝙼"),
    SCRIPT("script", "Script", "𝒮"),
    DOUBLE_STRUCK("double-struck", "Outline", "𝔻"),
    FRAKTUR("fraktur", "Fraktur", "𝔉"),
    CIRCLED("circled", "Circled", "Ⓒ"),
    SQUARED("squared", "Squared", "🅂"),
    UNDERLINE("underline", "Underline", "U̲"),
    STRIKETHROUGH("strikethrough", "Strike", "S̶"),
    NORMAL("normal", "Plain", "A")
}

object UnicodeFormatter {

    private const val UNDERLINE_CHAR = "\u0332"
    private const val STRIKETHROUGH_CHAR = "\u0336"

    private val BOLD_MAP = mapOf(
        'A' to "𝗔", 'B' to "𝗕", 'C' to "𝗖", 'D' to "𝗗", 'E' to "𝗘", 'F' to "𝗙", 'G' to "𝗚", 'H' to "𝗛", 'I' to "𝗜", 'J' to "𝗝",
        'K' to "𝗞", 'L' to "𝗟", 'M' to "𝗠", 'N' to "𝗡", 'O' to "𝗢", 'P' to "𝗣", 'Q' to "𝗤", 'R' to "𝗥", 'S' to "𝗦", 'T' to "𝗧",
        'U' to "𝗨", 'V' to "𝗩", 'W' to "𝗪", 'X' to "𝗫", 'Y' to "𝗬", 'Z' to "𝗭",
        'a' to "𝗮", 'b' to "𝗯", 'c' to "𝗰", 'd' to "𝗱", 'e' to "𝗲", 'f' to "𝗳", 'g' to "𝗴", 'h' to "𝗵", 'i' to "𝗶", 'j' to "𝗷",
        'k' to "𝗸", 'l' to "𝗹", 'm' to "𝗺", 'n' to "𝗻", 'o' to "𝗼", 'p' to "𝗽", 'q' to "𝗾", 'r' to "𝗿", 's' to "𝘀", 't' to "𝘁",
        'u' to "𝘂", 'v' to "𝘃", 'w' to "𝘄", 'x' to "𝘅", 'y' to "𝘆", 'z' to "𝘇",
        '0' to "𝟬", '1' to "𝟭", '2' to "𝟮", '3' to "𝟯", '4' to "𝟰", '5' to "𝟱", '6' to "𝟲", '7' to "𝟳", '8' to "𝟴", '9' to "𝟵"
    )

    private val ITALIC_MAP = mapOf(
        'A' to "𝘈", 'B' to "𝘉", 'C' to "𝘊", 'D' to "𝘋", 'E' to "𝘌", 'F' to "𝘍", 'G' to "𝘎", 'H' to "𝘏", 'I' to "𝘐", 'J' to "𝘑",
        'K' to "𝘒", 'L' to "𝘓", 'M' to "𝘔", 'N' to "𝘕", 'O' to "𝘖", 'P' to "𝘗", 'Q' to "𝘘", 'R' to "𝘙", 'S' to "𝘚", 'T' to "𝘛",
        'U' to "𝘜", 'V' to "𝘝", 'W' to "𝘞", 'X' to "𝘟", 'Y' to "𝘠", 'Z' to "𝘡",
        'a' to "𝘢", 'b' to "𝘣", 'c' to "𝘤", 'd' to "𝘥", 'e' to "𝘦", 'f' to "𝘧", 'g' to "𝘨", 'h' to "𝘩", 'i' to "𝘪", 'j' to "𝘫",
        'k' to "𝘬", 'l' to "𝘭", 'm' to "𝘮", 'n' to "𝘯", 'o' to "𝘰", 'p' to "𝘱", 'q' to "𝘲", 'r' to "𝘳", 's' to "𝘴", 't' to "𝘵",
        'u' to "𝘶", 'v' to "𝘷", 'w' to "𝘸", 'x' to "𝘹", 'y' to "𝘺", 'z' to "𝘻"
    )

    private val BOLD_ITALIC_MAP = mapOf(
        'A' to "𝘼", 'B' to "𝘽", 'C' to "𝘾", 'D' to "𝘿", 'E' to "𝙀", 'F' to "𝙁", 'G' to "𝙂", 'H' to "𝙃", 'I' to "𝙄", 'J' to "𝙅",
        'K' to "𝙆", 'L' to "𝙇", 'M' to "𝙈", 'N' to "𝙉", 'O' to "𝙊", 'P' to "𝙋", 'Q' to "𝙌", 'R' to "𝙍", 'S' to "𝙎", 'T' to "𝙏",
        'U' to "𝙐", 'V' to "𝙑", 'W' to "𝙒", 'X' to "𝙓", 'Y' to "𝙔", 'Z' to "𝙕",
        'a' to "𝙖", 'b' to "𝙗", 'c' to "𝙘", 'd' to "𝙙", 'e' to "𝙚", 'f' to "𝙛", 'g' to "𝙜", 'h' to "𝙝", 'i' to "𝙞", 'j' to "𝙟",
        'k' to "𝙠", 'l' to "𝙡", 'm' to "𝙢", 'n' to "𝙣", 'o' to "𝙤", 'p' to "𝙥", 'q' to "𝙦", 'r' to "𝙧", 's' to "𝙨", 't' to "𝙩",
        'u' to "𝙪", 'v' to "𝙫", 'w' to "𝙬", 'x' to "𝙭", 'y' to "𝙮", 'z' to "𝙯"
    )

    private val MONOSPACE_MAP = mapOf(
        'A' to "𝙰", 'B' to "𝙱", 'C' to "𝙲", 'D' to "𝙳", 'E' to "𝙴", 'F' to "𝙵", 'G' to "𝙶", 'H' to "𝙷", 'I' to "𝙸", 'J' to "𝙹",
        'K' to "𝙺", 'L' to "𝙻", 'M' to "𝙼", 'N' to "𝙽", 'O' to "𝙾", 'P' to "𝙿", 'Q' to "𝚀", 'R' to "𝚁", 'S' to "𝚂", 'T' to "𝚃",
        'U' to "𝚄", 'V' to "𝚅", 'W' to "𝚆", 'X' to "𝚇", 'Y' to "𝚈", 'Z' to "𝚉",
        'a' to "𝚊", 'b' to "𝚋", 'c' to "𝚌", 'd' to "𝚍", 'e' to "𝚎", 'f' to "𝚏", 'g' to "𝚐", 'h' to "𝚑", 'i' to "𝚒", 'j' to "𝚓",
        'k' to "𝚔", 'l' to "𝚕", 'm' to "𝚖", 'n' to "𝚗", 'o' to "𝚘", 'p' to "𝚙", 'q' to "𝚚", 'r' to "𝚛", 's' to "𝚜", 't' to "𝚝",
        'u' to "𝚞", 'v' to "𝚟", 'w' to "𝚠", 'x' to "𝚡", 'y' to "𝚢", 'z' to "𝚣",
        '0' to "𝟶", '1' to "𝟷", '2' to "𝟸", '3' to "𝟹", '4' to "𝟺", '5' to "𝟻", '6' to "𝟼", '7' to "𝟽", '8' to "𝟾", '9' to "𝟿"
    )

    private val SCRIPT_MAP = mapOf(
        'A' to "𝒜", 'B' to "𝐵", 'C' to "𝒞", 'D' to "𝒟", 'E' to "𝐸", 'F' to "𝐹", 'G' to "𝒢", 'H' to "𝐻", 'I' to "𝐼", 'J' to "𝒥",
        'K' to "𝒦", 'L' to "𝐿", 'M' to "𝑀", 'N' to "𝒩", 'O' to "𝒪", 'P' to "𝒫", 'Q' to "𝒬", 'R' to "𝑅", 'S' to "𝒮", 'T' to "𝒯",
        'U' to "𝒰", 'V' to "𝒱", 'W' to "𝒲", 'X' to "𝒳", 'Y' to "𝒴", 'Z' to "𝒵",
        'a' to "𝒶", 'b' to "𝒷", 'c' to "𝒸", 'd' to "𝒹", 'e' to "𝑒", 'f' to "𝒻", 'g' to "𝑔", 'h' to "𝒽", 'i' to "𝒾", 'j' to "𝒿",
        'k' to "𝓀", 'l' to "𝓁", 'm' to "𝓂", 'n' to "𝓃", 'o' to "𝑜", 'p' to "𝓅", 'q' to "𝓆", 'r' to "𝓇", 's' to "𝓈", 't' to "𝓉",
        'u' to "𝓊", 'v' to "𝓋", 'w' to "𝓌", 'x' to "𝓍", 'y' to "𝓎", 'z' to "𝓏"
    )

    private val DOUBLE_STRUCK_MAP = mapOf(
        'A' to "𝔸", 'B' to "𝔹", 'C' to "ℂ", 'D' to "𝔻", 'E' to "𝔼", 'F' to "𝔽", 'G' to "𝔾", 'H' to "ℍ", 'I' to "𝕀", 'J' to "𝕁",
        'K' to "𝕂", 'L' to "𝕃", 'M' to "𝕄", 'N' to "ℕ", 'O' to "𝕆", 'P' to "ℙ", 'Q' to "ℚ", 'R' to "ℝ", 'S' to "𝕊", 'T' to "𝕋",
        'U' to "𝕌", 'V' to "𝕍", 'W' to "𝕎", 'X' to "𝕏", 'Y' to "𝕐", 'Z' to "ℤ",
        'a' to "𝕒", 'b' to "𝕓", 'c' to "𝕔", 'd' to "𝕕", 'e' to "𝕖", 'f' to "𝕗", 'g' to "𝕘", 'h' to "𝕙", 'i' to "𝕚", 'j' to "𝕛",
        'k' to "𝕜", 'l' to "𝕝", 'm' to "𝕞", 'n' to "𝕟", 'o' to "𝕠", 'p' to "𝕡", 'q' to "𝕢", 'r' to "𝕣", 's' to "𝕤", 't' to "𝕥",
        'u' to "𝕦", 'v' to "𝕧", 'w' to "𝕨", 'x' to "𝕩", 'y' to "𝕪", 'z' to "𝕫",
        '0' to "𝟘", '1' to "𝟙", '2' to "𝟚", '3' to "𝟛", '4' to "𝟜", '5' to "𝟝", '6' to "𝟞", '7' to "𝟟", '8' to "𝟠", '9' to "𝟡"
    )

    private val FRAKTUR_MAP = mapOf(
        'A' to "𝔄", 'B' to "𝔅", 'C' to "ℭ", 'D' to "𝔇", 'E' to "𝔈", 'F' to "𝔉", 'G' to "𝔊", 'H' to "ℌ", 'I' to "ℑ", 'J' to "𝔍",
        'K' to "𝔎", 'L' to "𝔏", 'M' to "𝔐", 'N' to "𝔑", 'O' to "𝔒", 'P' to "𝔓", 'Q' to "𝔔", 'R' to "ℜ", 'S' to "𝔖", 'T' to "𝔗",
        'U' to "𝔘", 'V' to "𝔙", 'W' to "𝔚", 'X' to "𝔛", 'Y' to "𝔜", 'Z' to "ℨ",
        'a' to "𝔞", 'b' to "𝔟", 'c' to "𝔠", 'd' to "𝔡", 'e' to "𝔢", 'f' to "𝔣", 'g' to "𝔤", 'h' to "𝔥", 'i' to "𝔦", 'j' to "𝔧",
        'k' to "𝔨", 'l' to "𝔩", 'm' to "𝔪", 'n' to "𝔫", 'o' to "𝔬", 'p' to "𝔭", 'q' to "𝔮", 'r' to "𝔯", 's' to "𝔰", 't' to "𝔱",
        'u' to "𝔲", 'v' to "𝔳", 'w' to "𝔴", 'x' to "𝔵", 'y' to "𝔶", 'z' to "𝔷"
    )

    private val CIRCLED_MAP = mapOf(
        'A' to "Ⓐ", 'B' to "Ⓑ", 'C' to "Ⓒ", 'D' to "Ⓓ", 'E' to "Ⓔ", 'F' to "Ⓕ", 'G' to "Ⓖ", 'H' to "Ⓗ", 'I' to "Ⓘ", 'J' to "Ⓙ",
        'K' to "Ⓚ", 'L' to "Ⓛ", 'M' to "Ⓜ", 'N' to "Ⓝ", 'O' to "Ⓞ", 'P' to "Ⓟ", 'Q' to "Ⓠ", 'R' to "Ⓡ", 'S' to "Ⓢ", 'T' to "Ⓣ",
        'U' to "Ⓤ", 'V' to "Ⓥ", 'W' to "Ⓦ", 'X' to "Ⓧ", 'Y' to "Ⓨ", 'Z' to "Ⓩ",
        'a' to "ⓐ", 'b' to "ⓑ", 'c' to "ⓒ", 'd' to "ⓓ", 'e' to "ⓔ", 'f' to "ⓕ", 'g' to "ⓖ", 'h' to "ⓗ", 'i' to "ⓘ", 'j' to "ⓙ",
        'k' to "ⓚ", 'l' to "ⓛ", 'm' to "ⓜ", 'n' to "ⓝ", 'o' to "ⓞ", 'p' to "ⓟ", 'q' to "ⓠ", 'r' to "ⓡ", 's' to "ⓢ", 't' to "ⓣ",
        'u' to "ⓤ", 'v' to "ⓥ", 'w' to "ⓦ", 'x' to "ⓧ", 'y' to "ⓨ", 'z' to "ⓩ",
        '0' to "⓪", '1' to "①", '2' to "②", '3' to "③", '4' to "④", '5' to "⑤", '6' to "⑥", '7' to "⑦", '8' to "⑧", '9' to "⑨"
    )

    private val SQUARED_MAP = mapOf(
        'A' to "🄰", 'B' to "🄱", 'C' to "🄲", 'D' to "🄳", 'E' to "🄴", 'F' to "🄵", 'G' to "🄶", 'H' to "🄷", 'I' to "🄸", 'J' to "🄹",
        'K' to "🄺", 'L' to "🄻", 'M' to "🄼", 'N' to "🄽", 'O' to "🄾", 'P' to "🄿", 'Q' to "🅀", 'R' to "🅁", 'S' to "🅂", 'T' to "🅃",
        'U' to "🅄", 'V' to "🅅", 'W' to "🅆", 'X' to "🅇", 'Y' to "🅈", 'Z' to "🅉"
    )

    private val ALL_MAPS = listOf(
        BOLD_MAP,
        ITALIC_MAP,
        BOLD_ITALIC_MAP,
        MONOSPACE_MAP,
        SCRIPT_MAP,
        DOUBLE_STRUCK_MAP,
        FRAKTUR_MAP,
        CIRCLED_MAP,
        SQUARED_MAP
    )

    private val REVERSE_MAP: Map<String, Char> = buildMap {
        ALL_MAPS.forEach { map ->
            map.forEach { (ascii, styled) ->
                put(styled, ascii)
            }
        }
    }

    /**
     * Converts any styled Unicode characters back to plain ASCII and removes
     * combining underline/strikethrough marks so toggling styles works cleanly.
     */
    fun toPlainText(text: String): String {
        val sb = StringBuilder(text.length)
        var i = 0
        while (i < text.length) {
            val cp = text.codePointAt(i)
            val charCount = Character.charCount(cp)
            val chunk = text.substring(i, i + charCount)
            if (chunk != UNDERLINE_CHAR && chunk != STRIKETHROUGH_CHAR) {
                val plain = REVERSE_MAP[chunk]
                if (plain != null) {
                    sb.append(plain)
                } else {
                    sb.append(chunk)
                }
            }
            i += charCount
        }
        return sb.toString()
    }

    fun applyUnicodeFormat(text: String, style: FormatStyle): String {
        val plain = toPlainText(text)
        if (style == FormatStyle.NORMAL) return plain

        if (style == FormatStyle.UNDERLINE || style == FormatStyle.STRIKETHROUGH) {
            val mark = if (style == FormatStyle.UNDERLINE) UNDERLINE_CHAR else STRIKETHROUGH_CHAR
            val sb = StringBuilder(plain.length * 2)
            var i = 0
            while (i < plain.length) {
                val cp = plain.codePointAt(i)
                val charCount = Character.charCount(cp)
                val chunk = plain.substring(i, i + charCount)
                sb.append(chunk)
                if (chunk != "\n" && chunk != "\r") {
                    sb.append(mark)
                }
                i += charCount
            }
            return sb.toString()
        }

        val map = when (style) {
            FormatStyle.BOLD -> BOLD_MAP
            FormatStyle.ITALIC -> ITALIC_MAP
            FormatStyle.BOLD_ITALIC -> BOLD_ITALIC_MAP
            FormatStyle.MONOSPACE -> MONOSPACE_MAP
            FormatStyle.SCRIPT -> SCRIPT_MAP
            FormatStyle.DOUBLE_STRUCK -> DOUBLE_STRUCK_MAP
            FormatStyle.FRAKTUR -> FRAKTUR_MAP
            FormatStyle.CIRCLED -> CIRCLED_MAP
            FormatStyle.SQUARED -> SQUARED_MAP
            else -> MONOSPACE_MAP
        }

        val sb = StringBuilder(plain.length * 2)
        var i = 0
        while (i < plain.length) {
            val cp = plain.codePointAt(i)
            val charCount = Character.charCount(cp)
            if (charCount == 1) {
                val ch = plain[i]
                sb.append(map[ch] ?: ch.toString())
            } else {
                sb.append(plain, i, i + charCount)
            }
            i += charCount
        }
        return sb.toString()
    }

    data class SelectionFormatResult(
        val newText: String,
        val newStart: Int,
        val newEnd: Int
    )

    fun formatSelection(
        text: String,
        selectionStart: Int,
        selectionEnd: Int,
        style: FormatStyle
    ): SelectionFormatResult {
        val safeStart = minOf(selectionStart, selectionEnd).coerceIn(0, text.length)
        val safeEnd = maxOf(selectionStart, selectionEnd).coerceIn(0, text.length)
        if (safeStart == safeEnd) {
            return SelectionFormatResult(text, safeStart, safeEnd)
        }

        val before = text.substring(0, safeStart)
        val selected = text.substring(safeStart, safeEnd)
        val after = text.substring(safeEnd)
        val formatted = applyUnicodeFormat(selected, style)
        val newText = before + formatted + after

        return SelectionFormatResult(
            newText = newText,
            newStart = safeStart,
            newEnd = safeStart + formatted.length
        )
    }

    fun visualCharCount(text: String): Int {
        var count = 0
        var i = 0
        while (i < text.length) {
            val cp = text.codePointAt(i)
            val chunk = text.substring(i, i + Character.charCount(cp))
            if (chunk != UNDERLINE_CHAR && chunk != STRIKETHROUGH_CHAR) {
                count++
            }
            i += Character.charCount(cp)
        }
        return count
    }
}

package digital.zeppelinlabs.hookedin.ui.components

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import digital.zeppelinlabs.hookedin.data.api.OgDesignSpec
import digital.zeppelinlabs.hookedin.ui.theme.PlayfairDisplayFontFamily
import digital.zeppelinlabs.hookedin.ui.theme.PlusJakartaSansFontFamily

enum class OgTemplateType(val id: String, val label: String, val subtitle: String) {
    BOLD_STATEMENT("bold_statement", "Bold Statement", "Impactful headline & takeaway"),
    MINIMAL_QUOTE("minimal_quote", "Minimal Quote", "Editorial pull quote card"),
    PROBLEM_SOLUTION("problem_solution", "Problem / Solution", "Two-column contrast layout"),
    NUMBERED_TIPS("numbered_tips", "Numbered Tips", "Clean 1-2-3 lesson breakdown"),
    CHECKLIST("checklist", "Checklist", "Actionable checkmark items"),
    FRAMEWORK("framework", "Framework", "2x2 grid of labeled pillars"),
    COMPARISON("comparison", "Comparison", "Old way vs. new way")
}

fun parseHexColor(hex: String?, fallback: Color = Color(0xFF0A66C2)): Color {
    if (hex.isNullOrBlank()) return fallback
    return runCatching {
        Color(android.graphics.Color.parseColor(hex))
    }.getOrDefault(fallback)
}

@Composable
fun OgTemplatePreview(
    spec: OgDesignSpec,
    modifier: Modifier = Modifier
) {
    val accent = parseHexColor(spec.color)
    val template = OgTemplateType.entries.firstOrNull { it.id == spec.template }
        ?: OgTemplateType.BOLD_STATEMENT

    Surface(
        modifier = modifier
            .fillMaxWidth()
            .aspectRatio(1200f / 628f),
        shape = RoundedCornerShape(16.dp),
        color = Color.White,
        shadowElevation = 2.dp
    ) {
        when (template) {
            OgTemplateType.BOLD_STATEMENT -> BoldStatementCard(spec, accent)
            OgTemplateType.MINIMAL_QUOTE -> MinimalQuoteCard(spec, accent)
            OgTemplateType.PROBLEM_SOLUTION -> SplitColumnsCard(
                spec = spec,
                accent = accent,
                leftLabel = "PROBLEM",
                leftBg = Color(0xFFFEF2F2),
                leftColor = Color(0xFFB91C1C),
                rightLabel = "SOLUTION",
                rightBg = Color(0xFFECFDF5),
                rightColor = Color(0xFF047857)
            )
            OgTemplateType.COMPARISON -> SplitColumnsCard(
                spec = spec,
                accent = accent,
                leftLabel = "OLD WAY",
                leftBg = Color(0xFFF1F5F9),
                leftColor = Color(0xFF475569),
                rightLabel = "NEW WAY",
                rightBg = accent.copy(alpha = 0.1f),
                rightColor = accent
            )
            OgTemplateType.NUMBERED_TIPS -> NumberedTipsCard(spec, accent)
            OgTemplateType.CHECKLIST -> ChecklistCard(spec, accent)
            OgTemplateType.FRAMEWORK -> FrameworkCard(spec, accent)
        }
    }
}

@Composable
private fun BoldStatementCard(spec: OgDesignSpec, accent: Color) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.linearGradient(
                    listOf(accent, Color(0xFF0B1F3A))
                )
            )
            .padding(20.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            if (!spec.category.isNullOrBlank()) {
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .background(Color.White.copy(alpha = 0.18f))
                        .padding(horizontal = 8.dp, vertical = 3.dp)
                ) {
                    Text(
                        text = spec.category.uppercase(),
                        color = Color.White,
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.sp
                    )
                }
            } else {
                Spacer(Modifier.height(1.dp))
            }
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = spec.headline.ifBlank { "Your bold LinkedIn statement" },
                    fontFamily = PlayfairDisplayFontFamily,
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp,
                    lineHeight = 22.sp,
                    color = Color.White,
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis
                )
                if (!spec.subtitle.isNullOrBlank()) {
                    Text(
                        text = spec.subtitle,
                        fontFamily = PlusJakartaSansFontFamily,
                        fontSize = 11.sp,
                        color = Color.White.copy(alpha = 0.85f),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
            Text(
                text = "HookedIn",
                fontSize = 9.sp,
                color = Color.White.copy(alpha = 0.65f),
                fontWeight = FontWeight.SemiBold
            )
        }
    }
}

@Composable
private fun MinimalQuoteCard(spec: OgDesignSpec, accent: Color) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFFFAFBFD))
            .border(1.dp, Color(0xFFE2E8F0), RoundedCornerShape(16.dp))
            .padding(20.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Text(
            text = "“",
            fontFamily = PlayfairDisplayFontFamily,
            fontSize = 32.sp,
            lineHeight = 24.sp,
            color = accent
        )
        Text(
            text = spec.headline.ifBlank { "Consistency compounds faster than perfection." },
            fontFamily = PlayfairDisplayFontFamily,
            fontStyle = FontStyle.Italic,
            fontWeight = FontWeight.Bold,
            fontSize = 15.sp,
            lineHeight = 20.sp,
            color = Color(0xFF0F172A),
            textAlign = TextAlign.Center,
            maxLines = 4,
            overflow = TextOverflow.Ellipsis
        )
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(Modifier.width(18.dp).height(2.dp).background(accent))
            Text(
                text = spec.subtitle?.takeIf { it.isNotBlank() } ?: "HOOKEDIN CREATOR",
                fontSize = 9.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.8.sp,
                color = Color(0xFF475569)
            )
            Box(Modifier.width(18.dp).height(2.dp).background(accent))
        }
    }
}

@Composable
private fun SplitColumnsCard(
    spec: OgDesignSpec,
    accent: Color,
    leftLabel: String,
    leftBg: Color,
    leftColor: Color,
    rightLabel: String,
    rightBg: Color,
    rightColor: Color
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.White)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Text(
            text = spec.headline.ifBlank { "Before vs. After" },
            fontWeight = FontWeight.Bold,
            fontSize = 13.sp,
            color = Color(0xFF0F172A),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Row(
            modifier = Modifier.weight(1f).fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .clip(RoundedCornerShape(10.dp))
                    .background(leftBg)
                    .padding(10.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text(leftLabel, fontSize = 8.sp, fontWeight = FontWeight.Bold, color = leftColor)
                Text(
                    text = spec.leftText?.takeIf { it.isNotBlank() } ?: "Chasing trends and posting randomly.",
                    fontSize = 10.sp,
                    lineHeight = 13.sp,
                    color = Color(0xFF1E293B),
                    maxLines = 4,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .clip(RoundedCornerShape(10.dp))
                    .background(rightBg)
                    .padding(10.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text(rightLabel, fontSize = 8.sp, fontWeight = FontWeight.Bold, color = rightColor)
                Text(
                    text = spec.rightText?.takeIf { it.isNotBlank() } ?: "Clear pillars and structured hooks.",
                    fontSize = 10.sp,
                    lineHeight = 13.sp,
                    color = Color(0xFF1E293B),
                    maxLines = 4,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
        Box(Modifier.fillMaxWidth().height(3.dp).clip(RoundedCornerShape(2.dp)).background(accent))
    }
}

@Composable
private fun NumberedTipsCard(spec: OgDesignSpec, accent: Color) {
    val tips = spec.items.ifEmpty { listOf("Open with a crisp hook", "Keep paragraphs short", "End with one clear question") }
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.White)
            .padding(14.dp),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Text(
            text = spec.headline.ifBlank { "3 Tips That Matter" },
            fontWeight = FontWeight.Bold,
            fontSize = 14.sp,
            color = Color(0xFF0F172A),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            tips.take(3).forEachIndexed { idx, tip ->
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(20.dp)
                            .clip(CircleShape)
                            .background(accent),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "${idx + 1}",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                    }
                    Text(
                        text = tip,
                        fontSize = 10.sp,
                        color = Color(0xFF334155),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
        Text(
            text = spec.category?.uppercase() ?: "HOOKEDIN PLAYBOOK",
            fontSize = 8.sp,
            fontWeight = FontWeight.Bold,
            color = accent
        )
    }
}

@Composable
private fun ChecklistCard(spec: OgDesignSpec, accent: Color) {
    val items = spec.items.ifEmpty { listOf("Strong first 2 lines", "Scannable formatting", "One takeaway per post") }
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFFF8FAFC))
            .padding(14.dp),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Text(
            text = spec.headline.ifBlank { "Pre-Post Checklist" },
            fontWeight = FontWeight.Bold,
            fontSize = 14.sp,
            color = Color(0xFF0F172A),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
            items.take(3).forEach { item ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(Color.White)
                        .border(1.dp, Color(0xFFE2E8F0), RoundedCornerShape(8.dp))
                        .padding(horizontal = 8.dp, vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text("✓", color = accent, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                    Text(
                        text = item,
                        fontSize = 10.sp,
                        color = Color(0xFF1E293B),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
        Text("Ready to publish", fontSize = 8.sp, color = Color(0xFF64748B), fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun FrameworkCard(spec: OgDesignSpec, accent: Color) {
    val items = (spec.items + listOf("Hook", "Story", "Insight", "CTA")).take(4)
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.White)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Text(
            text = spec.headline.ifBlank { "4-Part Post Framework" },
            fontWeight = FontWeight.Bold,
            fontSize = 13.sp,
            color = Color(0xFF0F172A),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Row(Modifier.weight(1f).fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                FrameworkBox(items[0], accent, Modifier.weight(1f).fillMaxHeight())
                FrameworkBox(items[1], accent, Modifier.weight(1f).fillMaxHeight())
            }
            Row(Modifier.weight(1f).fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                FrameworkBox(items[2], accent, Modifier.weight(1f).fillMaxHeight())
                FrameworkBox(items[3], accent, Modifier.weight(1f).fillMaxHeight())
            }
        }
    }
}

@Composable
private fun FrameworkBox(text: String, accent: Color, modifier: Modifier = Modifier) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(accent.copy(alpha = 0.08f))
            .border(1.dp, accent.copy(alpha = 0.25f), RoundedCornerShape(8.dp))
            .padding(8.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = text,
            fontSize = 10.sp,
            fontWeight = FontWeight.SemiBold,
            color = Color(0xFF0F172A),
            textAlign = TextAlign.Center,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
    }
}

/**
 * Renders a crisp 1200x628 LinkedIn OG image PNG locally for instant sharing,
 * matching the selected template and accent color.
 */
fun renderOgBitmap(spec: OgDesignSpec): Bitmap {
    val width = 1200
    val height = 628
    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val accentInt = parseHexColor(spec.color).toArgb()
    val darkBg = android.graphics.Color.parseColor("#0B1F3A")

    val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    val isDark = spec.template == "bold_statement"
    if (isDark) {
        bgPaint.shader = android.graphics.LinearGradient(
            0f, 0f, width.toFloat(), height.toFloat(),
            accentInt, darkBg, android.graphics.Shader.TileMode.CLAMP
        )
    } else {
        bgPaint.color = android.graphics.Color.WHITE
    }
    canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), bgPaint)

    if (!isDark) {
        val barPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = accentInt }
        canvas.drawRect(0f, 0f, width.toFloat(), 14f, barPaint)
    }

    val titlePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
        color = if (isDark) android.graphics.Color.WHITE else android.graphics.Color.parseColor("#0F172A")
        textSize = if (spec.template == "minimal_quote") 54f else 62f
        typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
    }

    val headlineText = spec.headline.ifBlank { "HookedIn LinkedIn Graphic" }
    val headlineLayout = StaticLayout.Builder
        .obtain(headlineText, 0, headlineText.length, titlePaint, width - 160)
        .setAlignment(
            if (spec.template == "minimal_quote" || spec.alignment == "center")
                Layout.Alignment.ALIGN_CENTER
            else Layout.Alignment.ALIGN_NORMAL
        )
        .setMaxLines(4)
        .build()

    canvas.save()
    canvas.translate(80f, if (spec.template == "minimal_quote") 180f else 150f)
    headlineLayout.draw(canvas)
    canvas.restore()

    if (!spec.subtitle.isNullOrBlank()) {
        val subPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = if (isDark) android.graphics.Color.parseColor("#DCE8F8")
            else android.graphics.Color.parseColor("#475569")
            textSize = 30f
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
        }
        val subLayout = StaticLayout.Builder
            .obtain(spec.subtitle, 0, spec.subtitle.length, subPaint, width - 160)
            .setMaxLines(2)
            .build()
        canvas.save()
        canvas.translate(80f, 430f)
        subLayout.draw(canvas)
        canvas.restore()
    } else if (spec.items.isNotEmpty()) {
        val itemPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = if (isDark) android.graphics.Color.WHITE else android.graphics.Color.parseColor("#334155")
            textSize = 28f
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
        }
        var y = 320f
        spec.items.take(3).forEachIndexed { idx, item ->
            val cardRect = RectF(80f, y - 34f, width - 80f, y + 26f)
            val cardPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = android.graphics.Color.parseColor("#F1F5F9")
            }
            if (!isDark) canvas.drawRoundRect(cardRect, 14f, 14f, cardPaint)
            val prefix = if (spec.template == "checklist") "✓  " else "${idx + 1}.  "
            canvas.drawText(prefix + item.take(64), 104f, y + 6f, itemPaint)
            y += 76f
        }
    }

    val footerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = if (isDark) android.graphics.Color.parseColor("#BFD8F5") else accentInt
        textSize = 24f
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
    }
    canvas.drawText("HOOKEDIN", 80f, height - 48f, footerPaint)

    return bitmap
}

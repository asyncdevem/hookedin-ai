package digital.zeppelinlabs.hookedin.ui.screens

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Redo
import androidx.compose.material.icons.automirrored.outlined.Undo
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.unit.dp
import digital.zeppelinlabs.hookedin.data.api.CreatePostRequest
import digital.zeppelinlabs.hookedin.data.repository.HookedInRepository
import digital.zeppelinlabs.hookedin.data.store.SessionSnapshot
import digital.zeppelinlabs.hookedin.ui.components.LinkedInFeedPreviewCard
import digital.zeppelinlabs.hookedin.ui.components.StatusPill
import digital.zeppelinlabs.hookedin.util.FormatStyle
import digital.zeppelinlabs.hookedin.util.FormattingEngine
import digital.zeppelinlabs.hookedin.util.FormattingOptions
import digital.zeppelinlabs.hookedin.util.ShareUtils
import digital.zeppelinlabs.hookedin.util.UnicodeFormatter
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FormatScreen(
    prefillText: String?,
    session: SessionSnapshot,
    repository: HookedInRepository,
    onOpenTemplates: (String) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var value by remember(prefillText) {
        mutableStateOf(
            TextFieldValue(
                text = prefillText.orEmpty(),
                selection = TextRange(prefillText.orEmpty().length)
            )
        )
    }
    var undoStack by remember { mutableStateOf<List<String>>(emptyList()) }
    var redoStack by remember { mutableStateOf<List<String>>(emptyList()) }
    var showPreview by remember { mutableStateOf(false) }
    var addHashtags by remember { mutableStateOf(true) }
    var addCTA by remember { mutableStateOf(true) }
    var wideSpacing by remember { mutableStateOf(false) }
    var isSaving by remember { mutableStateOf(false) }

    fun pushEdit(newText: String, newRange: TextRange = TextRange(newText.length)) {
        if (newText != value.text) {
            undoStack = (undoStack + value.text).takeLast(30)
            redoStack = emptyList()
        }
        value = TextFieldValue(newText, newRange)
    }

    fun applyStyle(style: FormatStyle) {
        if (value.text.isEmpty()) return
        val start = minOf(value.selection.start, value.selection.end)
        val end = maxOf(value.selection.start, value.selection.end)
        if (start != end) {
            val res = UnicodeFormatter.formatSelection(value.text, start, end, style)
            pushEdit(res.newText, TextRange(res.newStart, res.newEnd))
        } else {
            val transformed = UnicodeFormatter.applyUnicodeFormat(value.text, style)
            pushEdit(transformed, TextRange(transformed.length))
        }
    }

    val charCount = remember(value.text) { UnicodeFormatter.visualCharCount(value.text) }
    val nearLimit = charCount > 2700
    val overLimit = charCount > 3000

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text("Format Studio", style = MaterialTheme.typography.headlineLarge)
                        Text(
                            text = "11 Unicode styles • Works offline",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                },
                actions = {
                    IconButton(
                        onClick = {
                            if (undoStack.isNotEmpty()) {
                                val prev = undoStack.last()
                                undoStack = undoStack.dropLast(1)
                                redoStack = redoStack + value.text
                                value = TextFieldValue(prev, TextRange(prev.length))
                            }
                        },
                        enabled = undoStack.isNotEmpty(),
                        modifier = Modifier.testTag("format_undo_button")
                    ) {
                        Icon(Icons.AutoMirrored.Outlined.Undo, contentDescription = "Undo")
                    }
                    IconButton(
                        onClick = {
                            if (redoStack.isNotEmpty()) {
                                val next = redoStack.last()
                                redoStack = redoStack.dropLast(1)
                                undoStack = undoStack + value.text
                                value = TextFieldValue(next, TextRange(next.length))
                            }
                        },
                        enabled = redoStack.isNotEmpty(),
                        modifier = Modifier.testTag("format_redo_button")
                    ) {
                        Icon(Icons.AutoMirrored.Outlined.Redo, contentDescription = "Redo")
                    }
                }
            )
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // Mode switch: Editor vs LinkedIn Preview
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = !showPreview,
                        onClick = { showPreview = false },
                        label = { Text("Editor") },
                        modifier = Modifier.heightIn(min = 48.dp)
                    )
                    FilterChip(
                        selected = showPreview,
                        onClick = { showPreview = true },
                        label = { Text("Preview") },
                        modifier = Modifier.heightIn(min = 48.dp)
                    )
                }
                StatusPill(
                    label = "$charCount / 3000",
                    containerColor = when {
                        overLimit -> MaterialTheme.colorScheme.errorContainer
                        nearLimit -> digital.zeppelinlabs.hookedin.ui.theme.AmberContainer
                        else -> MaterialTheme.colorScheme.surfaceVariant
                    },
                    contentColor = when {
                        overLimit -> MaterialTheme.colorScheme.onErrorContainer
                        nearLimit -> androidx.compose.ui.graphics.Color(0xFF92400E)
                        else -> MaterialTheme.colorScheme.onSurfaceVariant
                    }
                )
            }

            if (!showPreview) {
                // Unicode style toolbar (all 11 styles + Plain reset)
                Text(
                    text = if (value.selection.collapsed) "Tap a style to format all text (or highlight words first)"
                    else "Selection ready — tap a Unicode style",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    contentPadding = PaddingValues(vertical = 2.dp)
                ) {
                    items(FormatStyle.entries, key = { it.id }) { style ->
                        Surface(
                            onClick = { applyStyle(style) },
                            shape = MaterialTheme.shapes.small,
                            color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                            modifier = Modifier
                                .heightIn(min = 48.dp)
                                .testTag("unicode_style_${style.id}")
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = style.previewGlyph,
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.primary
                                )
                                Text(
                                    text = style.label,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                            }
                        }
                    }
                }

                OutlinedTextField(
                    value = value,
                    onValueChange = { next ->
                        if (next.text != value.text) {
                            undoStack = (undoStack + value.text).takeLast(30)
                            redoStack = emptyList()
                        }
                        value = next
                    },
                    placeholder = {
                        Text(
                            "Write your LinkedIn post or paste Markdown:\n**Bold hook**\n- Bullet point\n*italic takeaway*\n#linkedin #writing"
                        )
                    },
                    minLines = 9,
                    maxLines = 18,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("formatter_text_input")
                )

                // Auto-Format Engine card
                Surface(
                    shape = MaterialTheme.shapes.medium,
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text("Smart LinkedIn Cleanup", style = MaterialTheme.typography.titleSmall)
                            TextButton(
                                onClick = {
                                    val clean = UnicodeFormatter.toPlainText(value.text)
                                    pushEdit(clean)
                                },
                                modifier = Modifier.heightIn(min = 48.dp)
                            ) {
                                Text("Strip Styles")
                            }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            FilterChip(
                                selected = addCTA,
                                onClick = { addCTA = !addCTA },
                                label = { Text("Add CTA") },
                                modifier = Modifier.heightIn(min = 48.dp)
                            )
                            FilterChip(
                                selected = addHashtags,
                                onClick = { addHashtags = !addHashtags },
                                label = { Text("Sort #Tags") },
                                modifier = Modifier.heightIn(min = 48.dp)
                            )
                            FilterChip(
                                selected = wideSpacing,
                                onClick = { wideSpacing = !wideSpacing },
                                label = { Text("Wide") },
                                modifier = Modifier.heightIn(min = 48.dp)
                            )
                        }
                        Button(
                            onClick = {
                                if (value.text.isBlank()) {
                                    Toast.makeText(context, "Write some text first", Toast.LENGTH_SHORT).show()
                                    return@Button
                                }
                                val formatted = FormattingEngine.formatForLinkedIn(
                                    value.text,
                                    FormattingOptions(
                                        addHashtags = addHashtags,
                                        addCTA = addCTA,
                                        wideSpacing = wideSpacing
                                    )
                                )
                                pushEdit(formatted)
                            },
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 48.dp)
                                .testTag("format_auto_engine_button")
                        ) {
                            Icon(Icons.Outlined.AutoFixHigh, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(8.dp))
                            Text("Convert Markdown & Format for LinkedIn")
                        }
                    }
                }
            } else {
                LinkedInFeedPreviewCard(
                    authorName = session.user?.name ?: "Your Name",
                    authorSubtitle = session.user?.niche ?: "LinkedIn Creator • Just now",
                    avatarUrl = repository.resolveMediaUrl(session.user?.avatar),
                    content = value.text
                )
            }

            // Export / Save actions
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Button(
                    onClick = {
                        if (value.text.isBlank()) return@Button
                        ShareUtils.copyToClipboard(context, value.text)
                    },
                    modifier = Modifier
                        .weight(1f)
                        .heightIn(min = 48.dp)
                        .testTag("format_copy_button")
                ) {
                    Icon(Icons.Outlined.ContentCopy, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Copy")
                }
                OutlinedButton(
                    onClick = {
                        if (value.text.isBlank()) return@OutlinedButton
                        ShareUtils.shareToLinkedIn(context, value.text)
                    },
                    modifier = Modifier
                        .weight(1f)
                        .heightIn(min = 48.dp)
                        .testTag("format_share_linkedin_button")
                ) {
                    Icon(Icons.Outlined.Share, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("LinkedIn")
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                FilledTonalButton(
                    onClick = {
                        if (value.text.isBlank()) return@FilledTonalButton
                        scope.launch {
                            isSaving = true
                            if (session.isAuthenticated) {
                                repository.createPost(
                                    CreatePostRequest(
                                        rawContent = UnicodeFormatter.toPlainText(value.text),
                                        formattedContent = value.text,
                                        linkedInAccountId = session.activeLinkedInAccountId.takeIf { it != "all" }
                                    )
                                ).onSuccess {
                                    Toast.makeText(context, "Saved to HookedIn drafts", Toast.LENGTH_SHORT).show()
                                }.onFailure {
                                    repository.saveOfflineDraft("", value.text)
                                    Toast.makeText(context, "Saved offline (${it.message})", Toast.LENGTH_LONG).show()
                                }
                            } else {
                                repository.saveOfflineDraft("", value.text)
                                Toast.makeText(context, "Saved to offline drafts", Toast.LENGTH_SHORT).show()
                            }
                            isSaving = false
                        }
                    },
                    enabled = !isSaving,
                    modifier = Modifier
                        .weight(1f)
                        .heightIn(min = 48.dp)
                        .testTag("format_save_draft_button")
                ) {
                    Icon(Icons.Outlined.Save, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(if (session.isAuthenticated) "Save Draft" else "Save Offline")
                }
                OutlinedButton(
                    onClick = { onOpenTemplates(value.text) },
                    modifier = Modifier
                        .weight(1f)
                        .heightIn(min = 48.dp)
                        .testTag("format_og_graphic_button")
                ) {
                    Icon(Icons.Outlined.Palette, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("OG Graphic")
                }
            }

            Spacer(Modifier.height(24.dp))
        }
    }
}

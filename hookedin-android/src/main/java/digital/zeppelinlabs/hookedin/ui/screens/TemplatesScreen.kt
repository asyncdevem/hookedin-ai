package digital.zeppelinlabs.hookedin.ui.screens

import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import digital.zeppelinlabs.hookedin.R
import digital.zeppelinlabs.hookedin.data.api.OgDesignSpec
import digital.zeppelinlabs.hookedin.data.repository.HookedInRepository
import digital.zeppelinlabs.hookedin.data.store.SessionSnapshot
import digital.zeppelinlabs.hookedin.ui.components.ErrorBanner
import digital.zeppelinlabs.hookedin.ui.components.OgTemplatePreview
import digital.zeppelinlabs.hookedin.ui.components.OgTemplateType
import digital.zeppelinlabs.hookedin.ui.components.parseHexColor
import digital.zeppelinlabs.hookedin.ui.components.renderOgBitmap
import digital.zeppelinlabs.hookedin.util.ShareUtils
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TemplatesScreen(
    prefillContent: String?,
    session: SessionSnapshot,
    repository: HookedInRepository,
    onBack: () -> Unit
) {
    BackHandler(onBack = onBack)

    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    val initialHeadline = remember(prefillContent) {
        prefillContent?.lineSequence()?.firstOrNull { it.isNotBlank() }?.take(64)?.trim()
            ?: "Consistency compounds faster than perfection."
    }

    var selectedTemplate by remember { mutableStateOf(OgTemplateType.BOLD_STATEMENT) }
    var headline by remember(initialHeadline) { mutableStateOf(initialHeadline) }
    var subtitle by remember { mutableStateOf("Daily lessons for builders and founders") }
    var category by remember { mutableStateOf("LINKEDIN GROWTH") }
    var selectedColorHex by remember { mutableStateOf("#0A66C2") }
    var leftText by remember { mutableStateOf("Posting randomly when inspiration hits.") }
    var rightText by remember { mutableStateOf("Batching clear hooks around 3 content pillars.") }
    var itemsText by remember { mutableStateOf("Open with a crisp hook\nKeep paragraphs scannable\nEnd with one clear takeaway") }

    var isAnalyzing by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    val colorSwatches = listOf("#0A66C2", "#059669", "#7C3AED", "#DC2626", "#0F172A")

    val currentSpec = remember(selectedTemplate, headline, subtitle, category, selectedColorHex, leftText, rightText, itemsText) {
        OgDesignSpec(
            template = selectedTemplate.id,
            headline = headline,
            subtitle = subtitle,
            category = category,
            color = selectedColorHex,
            leftText = leftText,
            rightText = rightText,
            items = itemsText.lines().map { it.trim() }.filter { it.isNotEmpty() }
        )
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text("OG Graphics", style = MaterialTheme.typography.titleLarge)
                        Text("7 templates • Instant PNG export", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                },
                navigationIcon = {
                    IconButton(onClick = onBack, modifier = Modifier.testTag("templates_back_button")) {
                        Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = stringResource(R.string.cd_back))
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
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            if (errorMessage != null) {
                ErrorBanner(message = errorMessage.orEmpty(), onDismiss = { errorMessage = null })
            }

            // Live 1200x628 preview
            OgTemplatePreview(spec = currentSpec)

            // Template picker
            Text("Choose Template", style = MaterialTheme.typography.labelLarge)
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(OgTemplateType.entries, key = { it.id }) { tpl ->
                    FilterChip(
                        selected = selectedTemplate == tpl,
                        onClick = { selectedTemplate = tpl },
                        label = { Text(tpl.label) },
                        modifier = Modifier.heightIn(min = 48.dp).testTag("og_template_${tpl.id}")
                    )
                }
            }

            // Accent color picker
            Text("Accent Color", style = MaterialTheme.typography.labelLarge)
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                colorSwatches.forEach { hex ->
                    val active = selectedColorHex.equals(hex, ignoreCase = true)
                    Box(
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .size(36.dp)
                            .clip(CircleShape)
                            .background(parseHexColor(hex))
                            .then(
                                if (active) Modifier.border(3.dp, MaterialTheme.colorScheme.onBackground, CircleShape)
                                else Modifier
                            )
                            .clickable { selectedColorHex = hex }
                    )
                }
            }

            // AI Auto-Design button when connected & content provided
            if (session.isAuthenticated && !prefillContent.isNullOrBlank()) {
                FilledTonalButton(
                    onClick = {
                        scope.launch {
                            isAnalyzing = true
                            errorMessage = null
                            repository.analyzeOgAsset(prefillContent)
                                .onSuccess { spec ->
                                    OgTemplateType.entries.firstOrNull { it.id == spec.template }?.let {
                                        selectedTemplate = it
                                    }
                                    if (spec.headline.isNotBlank()) headline = spec.headline
                                    spec.subtitle?.let { subtitle = it }
                                    spec.category?.let { category = it }
                                    spec.leftText?.let { leftText = it }
                                    spec.rightText?.let { rightText = it }
                                    if (spec.items.isNotEmpty()) itemsText = spec.items.joinToString("\n")
                                    if (spec.color.isNotBlank()) selectedColorHex = spec.color
                                    Toast.makeText(context, "AI applied best layout!", Toast.LENGTH_SHORT).show()
                                }
                                .onFailure { errorMessage = it.message }
                            isAnalyzing = false
                        }
                    },
                    enabled = !isAnalyzing,
                    modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)
                ) {
                    Icon(Icons.Outlined.AutoAwesome, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(8.dp))
                    Text(if (isAnalyzing) "Analyzing post..." else "Auto-Design with AI")
                }
            }

            // Content fields
            Surface(
                shape = MaterialTheme.shapes.medium,
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = headline,
                        onValueChange = { headline = it },
                        label = { Text("Headline / Quote") },
                        modifier = Modifier.fillMaxWidth().testTag("og_headline_input")
                    )
                    OutlinedTextField(
                        value = subtitle,
                        onValueChange = { subtitle = it },
                        label = { Text("Subtitle / Attribution") },
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = category,
                        onValueChange = { category = it },
                        label = { Text("Category Badge") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (selectedTemplate == OgTemplateType.PROBLEM_SOLUTION || selectedTemplate == OgTemplateType.COMPARISON) {
                        OutlinedTextField(
                            value = leftText,
                            onValueChange = { leftText = it },
                            label = { Text(if (selectedTemplate == OgTemplateType.COMPARISON) "Old Way" else "Problem") },
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = rightText,
                            onValueChange = { rightText = it },
                            label = { Text(if (selectedTemplate == OgTemplateType.COMPARISON) "New Way" else "Solution") },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    if (selectedTemplate == OgTemplateType.NUMBERED_TIPS ||
                        selectedTemplate == OgTemplateType.CHECKLIST ||
                        selectedTemplate == OgTemplateType.FRAMEWORK
                    ) {
                        OutlinedTextField(
                            value = itemsText,
                            onValueChange = { itemsText = it },
                            label = { Text("Items (one per line)") },
                            minLines = 3,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }

            Button(
                onClick = {
                    val bmp = renderOgBitmap(currentSpec)
                    ShareUtils.shareBitmap(context, bmp, "hookedin_${selectedTemplate.id}.png")
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 52.dp)
                    .testTag("og_export_share_button")
            ) {
                Icon(Icons.Outlined.Share, contentDescription = null, modifier = Modifier.size(20.dp))
                Spacer(Modifier.width(8.dp))
                Text("Export & Share PNG (1200×628)")
            }

            Spacer(Modifier.height(24.dp))
        }
    }
}

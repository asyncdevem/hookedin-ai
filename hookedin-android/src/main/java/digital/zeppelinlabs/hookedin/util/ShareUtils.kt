package digital.zeppelinlabs.hookedin.util

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.widget.Toast
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileOutputStream

object ShareUtils {

    fun copyToClipboard(context: Context, text: String, label: String = "LinkedIn Post") {
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText(label, text))
        Toast.makeText(context, "Copied to clipboard", Toast.LENGTH_SHORT).show()
    }

    fun shareText(context: Context, text: String, subject: String? = null) {
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, text)
            if (!subject.isNullOrBlank()) {
                putExtra(Intent.EXTRA_SUBJECT, subject)
            }
        }
        val chooser = Intent.createChooser(sendIntent, "Share post")
        context.startActivity(chooser)
    }

    fun shareToLinkedIn(context: Context, text: String) {
        val linkedInPackage = "com.linkedin.android"
        val pm = context.packageManager
        val directIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, text)
            `package` = linkedInPackage
        }
        val resolved = pm.resolveActivity(directIntent, 0)
        if (resolved != null) {
            copyToClipboard(context, text)
            context.startActivity(directIntent)
        } else {
            copyToClipboard(context, text)
            shareText(context, text)
        }
    }

    fun openUrl(context: Context, url: String) {
        val cleanUrl = if (url.startsWith("http://") || url.startsWith("https://")) url else "https://$url"
        runCatching {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(cleanUrl))
            context.startActivity(intent)
        }.onFailure {
            Toast.makeText(context, "Unable to open link", Toast.LENGTH_SHORT).show()
        }
    }

    fun shareBitmap(context: Context, bitmap: Bitmap, fileName: String = "hookedin_graphic.png") {
        runCatching {
            val dir = File(context.cacheDir, "shared_images").apply { mkdirs() }
            val file = File(dir, fileName)
            FileOutputStream(file).use { out ->
                bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
            }
            val uri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                file
            )
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "image/png"
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            context.startActivity(Intent.createChooser(intent, "Share graphic"))
        }.onFailure {
            Toast.makeText(context, "Could not export image: ${it.message}", Toast.LENGTH_SHORT).show()
        }
    }
}

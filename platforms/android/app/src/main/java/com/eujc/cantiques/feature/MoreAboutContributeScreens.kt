package com.eujc.cantiques.feature

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowForward
import androidx.compose.material.icons.automirrored.outlined.OpenInNew
import androidx.compose.material.icons.outlined.Code
import androidx.compose.material.icons.outlined.Email
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.Flag
import androidx.compose.material.icons.outlined.Group
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.Language
import androidx.compose.material.icons.outlined.Mic
import androidx.compose.material.icons.outlined.MusicNote
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.Translate
import androidx.compose.material.icons.outlined.VerifiedUser
import androidx.compose.material.icons.outlined.VolunteerActivism
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.eujc.cantiques.BuildConfig
import com.eujc.cantiques.CantiquesAppViewModel
import com.eujc.cantiques.core.design.AdaptiveCenteredBox
import com.eujc.cantiques.core.design.LocalCantiquesColors
import com.eujc.cantiques.core.design.LocalCantiquesFonts
import com.eujc.cantiques.core.design.rememberAdaptiveLayoutSpec
import com.eujc.cantiques.ui.EujcBrandEmblem
import com.eujc.cantiques.ui.PwaSubScreenHeader

private data class MoreMenuEntry(
    val key: String,
    val icon: ImageVector,
    val title: String,
    val subtitle: String,
    val onClick: () -> Unit,
)

private data class ContributeTrackEntry(
    val icon: ImageVector,
    val title: String,
    val desc: String,
)

@Composable
fun MoreScreen(
    vm: CantiquesAppViewModel,
    onNavigateFavorites: () -> Unit,
    onNavigateHistory: () -> Unit,
    onNavigateSettings: () -> Unit,
    onNavigateContribute: () -> Unit,
    onNavigateAbout: () -> Unit,
) {
    val context = LocalContext.current
    val colors = LocalCantiquesColors.current
    val adaptive = rememberAdaptiveLayoutSpec()
    val favorites by vm.favorites.collectAsState()
    val recents by vm.recents.collectAsState()

    val favSub = if (favorites.size > 1) {
        vm.tr("favorites.countPlural", mapOf("count" to favorites.size))
    } else {
        vm.tr("favorites.count", mapOf("count" to favorites.size))
    }
    val recentSub = if (recents.size > 1) {
        vm.tr("more.recentCountPlural", mapOf("count" to recents.size))
    } else {
        vm.tr("more.recentCountSingular", mapOf("count" to recents.size))
    }

    val entries = listOf(
        MoreMenuEntry(
            key = "favorites",
            icon = Icons.Outlined.FavoriteBorder,
            title = vm.tr("nav.favorites"),
            subtitle = favSub,
            onClick = onNavigateFavorites,
        ),
        MoreMenuEntry(
            key = "history",
            icon = Icons.Outlined.Schedule,
            title = vm.tr("more.history"),
            subtitle = recentSub,
            onClick = onNavigateHistory,
        ),
        MoreMenuEntry(
            key = "settings",
            icon = Icons.Outlined.Settings,
            title = vm.tr("nav.settings"),
            subtitle = vm.tr("more.settingsSub"),
            onClick = onNavigateSettings,
        ),
        MoreMenuEntry(
            key = "report",
            icon = Icons.Outlined.Flag,
            title = vm.tr("more.report"),
            subtitle = vm.tr("more.reportSub"),
            onClick = { vm.openReportCustomTab(context, scope = "global") },
        ),
        MoreMenuEntry(
            key = "contribute",
            icon = Icons.Outlined.Group,
            title = vm.tr("more.contribute"),
            subtitle = vm.tr("more.contributeSub"),
            onClick = onNavigateContribute,
        ),
        MoreMenuEntry(
            key = "about",
            icon = Icons.Outlined.Info,
            title = vm.tr("more.about"),
            subtitle = vm.tr("more.aboutSub"),
            onClick = onNavigateAbout,
        ),
    )

    AdaptiveCenteredBox(
        maxWidth = 960.dp,
        modifier = Modifier.fillMaxSize(),
    ) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(horizontal = adaptive.horizontalPadding, vertical = 18.dp),
            verticalArrangement = Arrangement.spacedBy(18.dp),
        ) {
            item(key = "more_header") {
                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(
                        text = vm.tr("more.title"),
                        style = MaterialTheme.typography.headlineMedium,
                        color = colors.textPrimary,
                    )
                    Text(
                        text = vm.tr("more.subtitle"),
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.textSecondary,
                    )
                }
            }

            if (adaptive.twoColumnCards) {
                items(entries.chunked(2), key = { row -> row.joinToString("_") { it.key } }) { pair ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        pair.forEach { entry ->
                            Surface(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(18.dp))
                                    .clickable(onClick = entry.onClick),
                                color = colors.bgElevated,
                                shape = RoundedCornerShape(18.dp),
                                border = BorderStroke(1.dp, colors.borderSoft),
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(min = 72.dp)
                                        .padding(horizontal = 16.dp, vertical = 14.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(40.dp)
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(colors.accentPrimarySoft),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Icon(
                                            imageVector = entry.icon,
                                            contentDescription = null,
                                            tint = colors.accentPrimary,
                                            modifier = Modifier.size(20.dp),
                                        )
                                    }
                                    Column(
                                        modifier = Modifier.weight(1f),
                                        verticalArrangement = Arrangement.spacedBy(2.dp),
                                    ) {
                                        Text(
                                            text = entry.title,
                                            style = MaterialTheme.typography.titleMedium,
                                            color = colors.textPrimary,
                                        )
                                        Text(
                                            text = entry.subtitle,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = colors.textSecondary,
                                            maxLines = 2,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Outlined.ArrowForward,
                                        contentDescription = null,
                                        tint = colors.textTertiary,
                                        modifier = Modifier.size(17.dp),
                                    )
                                }
                            }
                        }
                        if (pair.size == 1) {
                            Spacer(Modifier.weight(1f))
                        }
                    }
                }
            } else {
                item(key = "more_list_card") {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        color = colors.bgElevated,
                        shape = RoundedCornerShape(24.dp),
                        border = BorderStroke(1.dp, colors.borderSoft),
                    ) {
                        Column(modifier = Modifier.fillMaxWidth()) {
                            entries.forEachIndexed { idx, entry ->
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(min = 68.dp)
                                        .clickable(onClick = entry.onClick)
                                        .padding(horizontal = 16.dp, vertical = 13.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(40.dp)
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(colors.accentPrimarySoft),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Icon(
                                            imageVector = entry.icon,
                                            contentDescription = null,
                                            tint = colors.accentPrimary,
                                            modifier = Modifier.size(20.dp),
                                        )
                                    }
                                    Column(
                                        modifier = Modifier.weight(1f),
                                        verticalArrangement = Arrangement.spacedBy(2.dp),
                                    ) {
                                        Text(
                                            text = entry.title,
                                            style = MaterialTheme.typography.titleMedium,
                                            color = colors.textPrimary,
                                        )
                                        Text(
                                            text = entry.subtitle,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = colors.textSecondary,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Outlined.ArrowForward,
                                        contentDescription = null,
                                        tint = colors.textTertiary,
                                        modifier = Modifier.size(17.dp),
                                    )
                                }
                                if (idx < entries.lastIndex) {
                                    HorizontalDivider(color = colors.borderSoft)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AboutScreen(
    vm: CantiquesAppViewModel,
    onBack: () -> Unit,
) {
    val context = LocalContext.current
    val colors = LocalCantiquesColors.current
    val adaptive = rememberAdaptiveLayoutSpec()
    val stats by vm.stats.collectAsState()

    val openExternalUrl: (String) -> Unit = { url ->
        runCatching {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
        }
    }

    AdaptiveCenteredBox(
        maxWidth = 1040.dp,
        modifier = Modifier.fillMaxSize(),
    ) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(horizontal = adaptive.horizontalPadding, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
        item(key = "about_header") {
            PwaSubScreenHeader(
                title = vm.tr("more.about"),
                onBack = onBack,
                backContentDescription = vm.tr("nav.more"),
            )
        }

        item(key = "about_hero") {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                color = colors.bgElevated,
                shape = RoundedCornerShape(24.dp),
                border = BorderStroke(1.dp, colors.borderSoft),
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 20.dp, vertical = 26.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    EujcBrandEmblem(isDark = colors.isDark, size = 76.dp)
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Text(
                            text = vm.tr("app.name"),
                            style = MaterialTheme.typography.headlineMedium,
                            color = colors.textPrimary,
                            textAlign = TextAlign.Center,
                        )
                        Text(
                            text = "${vm.tr("about.version")} · v${BuildConfig.VERSION_NAME}",
                            style = MaterialTheme.typography.labelMedium,
                            color = colors.accentPrimary,
                            textAlign = TextAlign.Center,
                        )
                    }
                    Text(
                        text = vm.tr("about.mission"),
                        style = MaterialTheme.typography.bodyMedium,
                        color = colors.textSecondary,
                        textAlign = TextAlign.Center,
                    )
                }
            }
        }

        val s = stats
        if (s != null) {
            item(key = "about_stats") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    AboutStatTile(
                        value = s.uniqueHymns.toString(),
                        label = vm.tr("about.hymns"),
                        modifier = Modifier.weight(1f),
                    )
                    AboutStatTile(
                        value = s.activeCategories.toString(),
                        label = vm.tr("about.activeCategories"),
                        modifier = Modifier.weight(1f),
                    )
                    AboutStatTile(
                        value = s.knownLanguagesCount.toString(),
                        label = vm.tr("about.languages"),
                        modifier = Modifier.weight(1f),
                    )
                }
            }

            val aboutLanguagesCard: @Composable () -> Unit = {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    color = colors.bgElevated,
                    shape = RoundedCornerShape(22.dp),
                    border = BorderStroke(1.dp, colors.borderSoft),
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Text(
                            text = vm.tr("about.byLanguage"),
                            style = MaterialTheme.typography.titleLarge,
                            color = colors.textPrimary,
                        )
                        Column(modifier = Modifier.fillMaxWidth()) {
                            s.languages.forEachIndexed { idx, lang ->
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 9.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(
                                        text = lang.label,
                                        style = MaterialTheme.typography.bodyMedium,
                                        fontWeight = FontWeight.Medium,
                                        color = colors.textPrimary,
                                    )
                                    Text(
                                        text = vm.tr("about.versions", mapOf("count" to lang.count)),
                                        style = MaterialTheme.typography.bodySmall,
                                        color = colors.textSecondary,
                                    )
                                }
                                if (idx < s.languages.lastIndex) {
                                    HorizontalDivider(color = colors.borderSoft)
                                }
                            }
                        }
                    }
                }
            }

            if (adaptive.screenWidthDp >= 720) {
                item(key = "about_split") {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(16.dp),
                        verticalAlignment = Alignment.Top,
                    ) {
                        Box(modifier = Modifier.weight(1f)) {
                            aboutLanguagesCard()
                        }
                        Column(
                            modifier = Modifier.weight(1.1f),
                            verticalArrangement = Arrangement.spacedBy(16.dp),
                        ) {
                            Surface(
                                modifier = Modifier.fillMaxWidth(),
                                color = colors.bgElevated,
                                shape = RoundedCornerShape(22.dp),
                                border = BorderStroke(1.dp, colors.borderSoft),
                            ) {
                                Column(
                                    modifier = Modifier.padding(18.dp),
                                    verticalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Text(
                                        text = vm.tr("about.editionTitle"),
                                        style = MaterialTheme.typography.titleLarge,
                                        color = colors.textPrimary,
                                    )
                                    Text(
                                        text = vm.tr("about.editionDesc"),
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = colors.textSecondary,
                                    )
                                }
                            }
                            Surface(
                                modifier = Modifier.fillMaxWidth(),
                                color = colors.bgElevated,
                                shape = RoundedCornerShape(20.dp),
                                border = BorderStroke(1.dp, colors.borderSoft),
                            ) {
                                Column(modifier = Modifier.fillMaxWidth()) {
                                    AboutLinkRow(
                                        icon = Icons.Outlined.Language,
                                        label = vm.tr("about.onlineApp"),
                                        trailingIcon = Icons.AutoMirrored.Outlined.OpenInNew,
                                        onClick = { openExternalUrl(BuildConfig.PWA_BASE_URL) },
                                    )
                                    HorizontalDivider(color = colors.borderSoft)
                                    AboutLinkRow(
                                        icon = Icons.Outlined.Code,
                                        label = vm.tr("about.developedBy"),
                                        trailingIcon = Icons.AutoMirrored.Outlined.OpenInNew,
                                        onClick = { openExternalUrl("https://lnk-studio.com") },
                                    )
                                    HorizontalDivider(color = colors.borderSoft)
                                    AboutLinkRow(
                                        icon = Icons.Outlined.Email,
                                        label = vm.tr("about.contact"),
                                        trailingIcon = Icons.AutoMirrored.Outlined.ArrowForward,
                                        onClick = { openExternalUrl("mailto:contact@lnk-studio.com") },
                                    )
                                    HorizontalDivider(color = colors.borderSoft)
                                    AboutLinkRow(
                                        icon = Icons.Outlined.Flag,
                                        label = vm.tr("more.report"),
                                        trailingIcon = Icons.AutoMirrored.Outlined.ArrowForward,
                                        onClick = { vm.openReportCustomTab(context, scope = "global") },
                                    )
                                }
                            }
                        }
                    }
                }
            } else {
                item(key = "about_languages") {
                    aboutLanguagesCard()
                }
            }
        }

        if (s == null || adaptive.screenWidthDp < 720) {
            item(key = "about_edition") {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    color = colors.bgElevated,
                    shape = RoundedCornerShape(22.dp),
                    border = BorderStroke(1.dp, colors.borderSoft),
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text(
                            text = vm.tr("about.editionTitle"),
                            style = MaterialTheme.typography.titleLarge,
                            color = colors.textPrimary,
                        )
                        Text(
                            text = vm.tr("about.editionDesc"),
                            style = MaterialTheme.typography.bodyMedium,
                            color = colors.textSecondary,
                        )
                    }
                }
            }

            item(key = "about_links") {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    color = colors.bgElevated,
                    shape = RoundedCornerShape(20.dp),
                    border = BorderStroke(1.dp, colors.borderSoft),
                ) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        AboutLinkRow(
                            icon = Icons.Outlined.Language,
                            label = vm.tr("about.onlineApp"),
                            trailingIcon = Icons.AutoMirrored.Outlined.OpenInNew,
                            onClick = { openExternalUrl(BuildConfig.PWA_BASE_URL) },
                        )
                        HorizontalDivider(color = colors.borderSoft)
                        AboutLinkRow(
                            icon = Icons.Outlined.Code,
                            label = vm.tr("about.developedBy"),
                            trailingIcon = Icons.AutoMirrored.Outlined.OpenInNew,
                            onClick = { openExternalUrl("https://lnk-studio.com") },
                        )
                        HorizontalDivider(color = colors.borderSoft)
                        AboutLinkRow(
                            icon = Icons.Outlined.Email,
                            label = vm.tr("about.contact"),
                            trailingIcon = Icons.AutoMirrored.Outlined.ArrowForward,
                            onClick = { openExternalUrl("mailto:contact@lnk-studio.com") },
                        )
                        HorizontalDivider(color = colors.borderSoft)
                        AboutLinkRow(
                            icon = Icons.Outlined.Flag,
                            label = vm.tr("more.report"),
                            trailingIcon = Icons.AutoMirrored.Outlined.ArrowForward,
                            onClick = { vm.openReportCustomTab(context, scope = "global") },
                        )
                    }
                }
            }
        }

        item(key = "about_footer") {
            Text(
                text = vm.tr("about.footer"),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 8.dp),
                style = MaterialTheme.typography.bodySmall,
                color = colors.textTertiary,
                textAlign = TextAlign.Center,
            )
        }
    }
    }
}

@Composable
private fun AboutStatTile(
    value: String,
    label: String,
    modifier: Modifier = Modifier,
) {
    val colors = LocalCantiquesColors.current
    Surface(
        modifier = modifier,
        color = colors.bgElevated,
        shape = RoundedCornerShape(18.dp),
        border = BorderStroke(1.dp, colors.borderSoft),
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 14.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Text(
                text = value,
                fontFamily = LocalCantiquesFonts.current.display,
                fontWeight = FontWeight.Bold,
                fontSize = 21.sp,
                color = colors.accentPrimary,
                maxLines = 1,
            )
            Text(
                text = label,
                fontSize = 11.sp,
                fontWeight = FontWeight.Medium,
                color = colors.textSecondary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun AboutLinkRow(
    icon: ImageVector,
    label: String,
    trailingIcon: ImageVector,
    onClick: () -> Unit,
) {
    val colors = LocalCantiquesColors.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 56.dp)
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = colors.accentPrimary,
            modifier = Modifier.size(18.dp),
        )
        Text(
            text = label,
            style = MaterialTheme.typography.titleMedium,
            color = colors.textPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )
        Icon(
            imageVector = trailingIcon,
            contentDescription = null,
            tint = colors.textTertiary,
            modifier = Modifier.size(16.dp),
        )
    }
}

@Composable
fun ContributeScreen(
    vm: CantiquesAppViewModel,
    onBack: () -> Unit,
) {
    val context = LocalContext.current
    val colors = LocalCantiquesColors.current
    val adaptive = rememberAdaptiveLayoutSpec()

    val tracks = listOf(
        ContributeTrackEntry(
            icon = Icons.Outlined.Code,
            title = vm.tr("contribute.trackDevTitle"),
            desc = vm.tr("contribute.trackDevDesc"),
        ),
        ContributeTrackEntry(
            icon = Icons.Outlined.MusicNote,
            title = vm.tr("contribute.trackContentTitle"),
            desc = vm.tr("contribute.trackContentDesc"),
        ),
        ContributeTrackEntry(
            icon = Icons.Outlined.Translate,
            title = vm.tr("contribute.trackTranslationTitle"),
            desc = vm.tr("contribute.trackTranslationDesc"),
        ),
        ContributeTrackEntry(
            icon = Icons.Outlined.Mic,
            title = vm.tr("contribute.trackAudioTitle"),
            desc = vm.tr("contribute.trackAudioDesc"),
        ),
        ContributeTrackEntry(
            icon = Icons.Outlined.VerifiedUser,
            title = vm.tr("contribute.trackModerationTitle"),
            desc = vm.tr("contribute.trackModerationDesc"),
        ),
        ContributeTrackEntry(
            icon = Icons.Outlined.VolunteerActivism,
            title = vm.tr("contribute.trackSupportTitle"),
            desc = vm.tr("contribute.trackSupportDesc"),
        ),
    )

    val trackCols = adaptive.gridColumns

    AdaptiveCenteredBox(
        maxWidth = 1040.dp,
        modifier = Modifier.fillMaxSize(),
    ) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(horizontal = adaptive.horizontalPadding, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item(key = "contrib_header") {
                PwaSubScreenHeader(
                    title = vm.tr("contribute.title"),
                    subtitle = vm.tr("contribute.subtitle"),
                    onBack = onBack,
                    backContentDescription = vm.tr("nav.more"),
                )
            }

            items(tracks.chunked(trackCols), key = { row -> row.joinToString("_") { it.title } }) { rowTracks ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    rowTracks.forEach { track ->
                        Surface(
                            modifier = Modifier.weight(1f),
                            color = colors.bgElevated,
                            shape = RoundedCornerShape(18.dp),
                            border = BorderStroke(1.dp, colors.borderSoft),
                        ) {
                            Row(
                                modifier = Modifier.padding(16.dp),
                                verticalAlignment = Alignment.Top,
                                horizontalArrangement = Arrangement.spacedBy(14.dp),
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(40.dp)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(colors.accentPrimarySoft),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Icon(
                                        imageVector = track.icon,
                                        contentDescription = null,
                                        tint = colors.accentPrimary,
                                        modifier = Modifier.size(20.dp),
                                    )
                                }
                                Column(
                                    modifier = Modifier.weight(1f),
                                    verticalArrangement = Arrangement.spacedBy(4.dp),
                                ) {
                                    Text(
                                        text = track.title,
                                        style = MaterialTheme.typography.titleLarge,
                                        color = colors.textPrimary,
                                    )
                                    Text(
                                        text = track.desc,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = colors.textSecondary,
                                    )
                                }
                            }
                        }
                    }
                    repeat(trackCols - rowTracks.size) {
                        Spacer(Modifier.weight(1f))
                    }
                }
            }

            item(key = "contrib_actions") {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 4.dp),
                    color = colors.bgElevated,
                    shape = RoundedCornerShape(22.dp),
                    border = BorderStroke(1.dp, colors.borderSoft),
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Text(
                            text = vm.tr("contribute.quickActions"),
                            style = MaterialTheme.typography.titleLarge,
                            color = colors.textPrimary,
                        )
                        if (adaptive.twoColumnCards) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                Button(
                                    modifier = Modifier
                                        .weight(1f)
                                        .heightIn(min = 46.dp),
                                    shape = RoundedCornerShape(12.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = colors.accentPrimary),
                                    onClick = { vm.openReportCustomTab(context, scope = "global") },
                                ) {
                                    Icon(Icons.Outlined.MusicNote, contentDescription = null, modifier = Modifier.size(17.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text(vm.tr("contribute.proposeHymn"), maxLines = 1, overflow = TextOverflow.Ellipsis)
                                }
                                OutlinedButton(
                                    modifier = Modifier
                                        .weight(1f)
                                        .heightIn(min = 46.dp),
                                    shape = RoundedCornerShape(12.dp),
                                    onClick = { vm.openReportCustomTab(context, scope = "global") },
                                ) {
                                    Icon(Icons.Outlined.Flag, contentDescription = null, modifier = Modifier.size(17.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text(vm.tr("contribute.reportOrFix"), maxLines = 1, overflow = TextOverflow.Ellipsis)
                                }
                                OutlinedButton(
                                    modifier = Modifier
                                        .weight(1f)
                                        .heightIn(min = 46.dp),
                                    shape = RoundedCornerShape(12.dp),
                                    onClick = {
                                        runCatching {
                                            val intent = Intent(
                                                Intent.ACTION_VIEW,
                                                Uri.parse("https://github.com/Lemuelnk/cantiques-eujc"),
                                            ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                            context.startActivity(intent)
                                        }
                                    },
                                ) {
                                    Text(vm.tr("contribute.githubRepo"), maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Spacer(Modifier.width(6.dp))
                                    Icon(Icons.AutoMirrored.Outlined.OpenInNew, contentDescription = null, modifier = Modifier.size(17.dp))
                                }
                            }
                        } else {
                            Button(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 46.dp),
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = colors.accentPrimary),
                                onClick = { vm.openReportCustomTab(context, scope = "global") },
                            ) {
                                Icon(Icons.Outlined.MusicNote, contentDescription = null, modifier = Modifier.size(17.dp))
                                Spacer(Modifier.width(8.dp))
                                Text(vm.tr("contribute.proposeHymn"))
                            }
                            OutlinedButton(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 46.dp),
                                shape = RoundedCornerShape(12.dp),
                                onClick = { vm.openReportCustomTab(context, scope = "global") },
                            ) {
                                Icon(Icons.Outlined.Flag, contentDescription = null, modifier = Modifier.size(17.dp))
                                Spacer(Modifier.width(8.dp))
                                Text(vm.tr("contribute.reportOrFix"))
                            }
                            OutlinedButton(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 46.dp),
                                shape = RoundedCornerShape(12.dp),
                                onClick = {
                                    runCatching {
                                        val intent = Intent(
                                            Intent.ACTION_VIEW,
                                            Uri.parse("https://github.com/Lemuelnk/cantiques-eujc"),
                                        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                        context.startActivity(intent)
                                    }
                                },
                            ) {
                                Text(vm.tr("contribute.githubRepo"))
                                Spacer(Modifier.width(8.dp))
                                Icon(Icons.AutoMirrored.Outlined.OpenInNew, contentDescription = null, modifier = Modifier.size(17.dp))
                            }
                        }
                    }
                }
            }
        }
    }
}

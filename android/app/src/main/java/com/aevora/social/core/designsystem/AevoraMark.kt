package com.aevora.social.core.designsystem

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics

/**
 * Custom geometric AEVORA "A" architectural apex mark.
 */
@Composable
fun AevoraMark(
    color: Color,
    accent: Color = ChampagneGold,
    modifier: Modifier = Modifier,
) {
    Canvas(
        modifier = modifier.semantics { contentDescription = "AEVORA logo" }
    ) {
        val w = size.width
        val h = size.height
        val strokeWidth = w * 0.08f

        val apex = Path().apply {
            moveTo(w * 0.16f, h * 0.88f)
            lineTo(w * 0.50f, h * 0.12f)
            lineTo(w * 0.84f, h * 0.88f)
        }
        drawPath(
            path = apex,
            color = color,
            style = Stroke(
                width = strokeWidth,
                cap = StrokeCap.Square,
                join = StrokeJoin.Miter,
            ),
        )

        drawLine(
            color = accent,
            start = Offset(w * 0.30f, h * 0.62f),
            end = Offset(w * 0.70f, h * 0.62f),
            strokeWidth = strokeWidth * 0.75f,
            cap = StrokeCap.Square,
        )
    }
}

package com.aevora.social

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.aevora.social.core.designsystem.AevoraTheme
import com.aevora.social.core.navigation.AevoraNavHost
import dagger.hilt.android.AndroidEntryPoint

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            AevoraTheme(darkTheme = true) {
                AevoraNavHost()
            }
        }
    }
}

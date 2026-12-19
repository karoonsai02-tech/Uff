package com.aevora.social.core.network

import kotlinx.serialization.Serializable

@Serializable
data class DependencyHealthDto(
    val status: String,
    val latencyMs: Long? = null,
)

@Serializable
data class HealthDependenciesDto(
    val database: DependencyHealthDto,
    val redis: DependencyHealthDto,
    val objectStorage: DependencyHealthDto,
    val pushNotifications: DependencyHealthDto,
)

@Serializable
data class HealthResponseDto(
    val status: String,
    val service: String,
    val milestone: String,
    val environment: String,
    val timestamp: String,
    val uptimeSeconds: Long,
    val dependencies: HealthDependenciesDto,
)

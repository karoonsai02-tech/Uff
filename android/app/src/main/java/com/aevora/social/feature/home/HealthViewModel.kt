package com.aevora.social.feature.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.aevora.social.core.network.HealthResponseDto
import com.aevora.social.domain.repository.HealthRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

sealed interface HealthUiState {
    data object Loading : HealthUiState
    data class Success(val report: HealthResponseDto) : HealthUiState
    data class Error(val message: String) : HealthUiState
}

@HiltViewModel
class HealthViewModel @Inject constructor(
    private val healthRepository: HealthRepository,
) : ViewModel() {

    private val _state = MutableStateFlow<HealthUiState>(HealthUiState.Loading)
    val state: StateFlow<HealthUiState> = _state.asStateFlow()

    init {
        refresh()
    }

    fun refresh() {
        _state.value = HealthUiState.Loading
        viewModelScope.launch {
            healthRepository.fetchHealth()
                .onSuccess { report ->
                    _state.value = HealthUiState.Success(report)
                }
                .onFailure { throwable ->
                    _state.value = HealthUiState.Error(
                        throwable.message ?: "Unable to reach the AEVORA API server."
                    )
                }
        }
    }
}

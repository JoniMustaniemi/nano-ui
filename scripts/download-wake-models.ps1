# Downloads openWakeWord ONNX feature models (and optional hey_jarvis for dev testing).
$ErrorActionPreference = "Stop"
$Release = "v0.5.1"
$Base = "https://github.com/dscripka/openWakeWord/releases/download/$Release"
$Dest = Join-Path $PSScriptRoot "..\static\models\wake"
New-Item -ItemType Directory -Force -Path $Dest | Out-Null

$Files = @(
  "melspectrogram.onnx",
  "embedding_model.onnx",
  "hey_jarvis_v0.1.onnx"
)

foreach ($File in $Files) {
  $Out = Join-Path $Dest $File
  Write-Host "Fetching $File ..."
  Invoke-WebRequest -Uri "$Base/$File" -OutFile $Out
}

Write-Host "Done. Train and copy hey_nano_v0.1.onnx into $Dest (see README.md)."
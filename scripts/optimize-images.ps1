$assetDirectory = Join-Path $PSScriptRoot '..\src\assets\lib'
$optimizedDirectory = Join-Path $assetDirectory 'optimized'
$maximumDimension = 1920
$jpegQuality = 82

Add-Type -AssemblyName System.Drawing
[System.IO.Directory]::CreateDirectory($optimizedDirectory) | Out-Null

$jpegEncoder = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
  Where-Object { $_.MimeType -eq 'image/jpeg' }
$encoderParameters = [System.Drawing.Imaging.EncoderParameters]::new(1)
$encoderParameters.Param[0] = [System.Drawing.Imaging.EncoderParameter]::new(
  [System.Drawing.Imaging.Encoder]::Quality,
  [long]$jpegQuality
)

$images = Get-ChildItem -Path $assetDirectory -File |
  Where-Object { $_.Extension -match '^\.(jpe?g)$' }

if (-not $images) {
  throw "No JPEG images found in $assetDirectory"
}

foreach ($file in $images) {
  $source = $null
  $bitmap = $null
  $graphics = $null

  try {
    $source = [System.Drawing.Image]::FromFile($file.FullName)
    $scale = [Math]::Min(1.0, $maximumDimension / [double][Math]::Max($source.Width, $source.Height))
    $width = [Math]::Max(1, [int][Math]::Round($source.Width * $scale))
    $height = [Math]::Max(1, [int][Math]::Round($source.Height * $scale))
    $bitmap = [System.Drawing.Bitmap]::new($width, $height)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $graphics.DrawImage($source, 0, 0, $width, $height)

    $outputPath = Join-Path $optimizedDirectory $file.Name
    $bitmap.Save($outputPath, $jpegEncoder, $encoderParameters)
    $optimizedBytes = (Get-Item $outputPath).Length
    if ($optimizedBytes -ge $file.Length) {
      Remove-Item -LiteralPath $outputPath
      Copy-Item -LiteralPath $file.FullName -Destination $outputPath
      '{0}: kept original size' -f $file.Name
      continue
    }
    '{0}: {1:N1} KB -> {2:N1} KB' -f $file.Name, ($file.Length / 1KB), ($optimizedBytes / 1KB)
  }
  finally {
    if ($graphics) { $graphics.Dispose() }
    if ($bitmap) { $bitmap.Dispose() }
    if ($source) { $source.Dispose() }
  }
}

$encoderParameters.Dispose()

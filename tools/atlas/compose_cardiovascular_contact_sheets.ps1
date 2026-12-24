param(
  [Parameter(Mandatory = $true)]
  [string]$ReviewDirectory
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = (Resolve-Path -LiteralPath $ReviewDirectory).Path

function New-ContactSheet {
  param(
    [object[]]$Items,
    [int]$Columns,
    [string]$OutputName,
    [int]$TileWidth,
    [int]$TileHeight
  )

  $outputPath = Join-Path $root $OutputName
  if (Test-Path -LiteralPath $outputPath) {
    throw "Refusing to overwrite contact sheet: $outputPath"
  }
  foreach ($item in $Items) {
    $item.Path = Join-Path $root $item.File
    if (-not (Test-Path -LiteralPath $item.Path)) {
      throw "Missing review image: $($item.Path)"
    }
  }

  $rows = [Math]::Ceiling($Items.Count / $Columns)
  $bitmap = New-Object System.Drawing.Bitmap ($Columns * $TileWidth), ($rows * $TileHeight)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.Clear([System.Drawing.Color]::FromArgb(20, 25, 34))
  $font = New-Object System.Drawing.Font 'Segoe UI', 13, ([System.Drawing.FontStyle]::Bold)
  $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
  $index = 0
  try {
    foreach ($item in $Items) {
      $column = $index % $Columns
      $row = [Math]::Floor($index / $Columns)
      $x = $column * $TileWidth
      $y = $row * $TileHeight
      $graphics.DrawString($item.Label, $font, $brush, $x + 10, $y + 6)
      $image = [System.Drawing.Image]::FromFile($item.Path)
      try {
        $availableWidth = $TileWidth - 16
        $availableHeight = $TileHeight - 42
        $scale = [Math]::Min($availableWidth / $image.Width, $availableHeight / $image.Height)
        $width = [int]($image.Width * $scale)
        $height = [int]($image.Height * $scale)
        $left = $x + [int](($TileWidth - $width) / 2)
        $top = $y + 34 + [int](($availableHeight - $height) / 2)
        $graphics.DrawImage($image, $left, $top, $width, $height)
      }
      finally {
        $image.Dispose()
      }
      $index++
    }
    $bitmap.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
  }
  finally {
    $brush.Dispose()
    $font.Dispose()
    $graphics.Dispose()
    $bitmap.Dispose()
  }
  Write-Output "CONTACT_SHEET $outputPath"
}

$heart = @(
  @{ File = 'heart-only-front.png'; Label = 'Heart / front' },
  @{ File = 'heart-only-back.png'; Label = 'Heart / back' },
  @{ File = 'heart-only-left.png'; Label = 'Heart / left' },
  @{ File = 'heart-only-right.png'; Label = 'Heart / right' },
  @{ File = 'heart-only-oblique.png'; Label = 'Heart / oblique' },
  @{ File = 'heart-coronary-closeup.png'; Label = 'Coronary close-up' }
)
New-ContactSheet $heart 3 'review-heart.png' 640 600

$vessels = @(
  @{ File = 'arteries-only-front.png'; Label = 'Arteries / front' },
  @{ File = 'arteries-only-back.png'; Label = 'Arteries / back' },
  @{ File = 'veins-only-front.png'; Label = 'Veins / front' },
  @{ File = 'veins-only-back.png'; Label = 'Veins / back' },
  @{ File = 'vascular-combined-front.png'; Label = 'Arteries + Veins / front' },
  @{ File = 'vascular-combined-back.png'; Label = 'Arteries + Veins / back' }
)
New-ContactSheet $vessels 3 'review-arteries-veins.png' 640 600

$regions = @(
  @{ File = 'region-head-neck.png'; Label = 'Head and neck' },
  @{ File = 'region-thorax.png'; Label = 'Thorax' },
  @{ File = 'region-abdomen.png'; Label = 'Abdomen' },
  @{ File = 'region-pelvis.png'; Label = 'Pelvis' },
  @{ File = 'region-upper-limbs.png'; Label = 'Upper limbs' },
  @{ File = 'region-hands.png'; Label = 'Hands / source landmark crop' },
  @{ File = 'region-lower-limbs.png'; Label = 'Lower limbs' },
  @{ File = 'region-feet.png'; Label = 'Feet / source landmark crop' }
)
New-ContactSheet $regions 4 'review-regions.png' 480 560

$beforeAfter = @()
$pairs = @(
  @{ Name = 'full-body'; Label = 'Full body' },
  @{ Name = 'head-neck'; Label = 'Head and neck' },
  @{ Name = 'thorax'; Label = 'Thorax' },
  @{ Name = 'abdomen'; Label = 'Abdomen' },
  @{ Name = 'pelvis'; Label = 'Pelvis' },
  @{ Name = 'upper-limbs'; Label = 'Upper limbs' },
  @{ Name = 'hands'; Label = 'Hands' },
  @{ Name = 'lower-limbs'; Label = 'Lower limbs' },
  @{ Name = 'feet'; Label = 'Feet' }
)
foreach ($pair in $pairs) {
  $beforeAfter += @{ File = "source-before-$($pair.Name).png"; Label = "$($pair.Label) / SOURCE (.blend)" }
  $beforeAfter += @{ File = "candidate-after-$($pair.Name).png"; Label = "$($pair.Label) / FILTERED GLB" }
}
New-ContactSheet $beforeAfter 4 'review-before-after.png' 480 560

$multiLayer = @(
  @{ File = 'multilayer-heart-plus-skeletal.png'; Label = 'Heart + Skeletal (source .blend)' },
  @{ File = 'multilayer-heart-plus-respiratory.png'; Label = 'Heart + Respiratory (source .blend)' },
  @{ File = 'multilayer-cardiovascular-plus-skeletal.png'; Label = 'Cardiovascular + Skeletal (source .blend)' },
  @{ File = 'multilayer-cardiovascular-plus-respiratory.png'; Label = 'Cardiovascular + Respiratory (source .blend)' },
  @{ File = 'multilayer-cardiovascular-plus-digestive.png'; Label = 'Cardiovascular + Digestive (source .blend)' },
  @{ File = 'multilayer-cardiovascular-plus-urinary.png'; Label = 'Cardiovascular + Urinary (source .blend)' }
)
New-ContactSheet $multiLayer 3 'review-multilayer.png' 640 600

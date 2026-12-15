param(
  [Parameter(Mandatory = $true)]
  [string]$DestinationRepo
)

$source = Join-Path (Split-Path $PSScriptRoot -Parent) 'src\app\shared-form'
$destinationRoot = (Resolve-Path -LiteralPath $DestinationRepo).Path
$destinationForm = Join-Path $destinationRoot 'src\app\dinosaur-form'
$destination = Join-Path $destinationRoot 'src\app\shared-form'

if (-not (Test-Path -LiteralPath $source -PathType Container)) {
  throw 'The canonical shared-form folder is missing.'
}

if (-not (Test-Path -LiteralPath $destinationForm -PathType Container)) {
  throw 'The destination must be an AnimalDatabaseDinosaurSection checkout.'
}

if ([string]::Equals((Resolve-Path -LiteralPath $source).Path, $destination, [StringComparison]::OrdinalIgnoreCase)) {
  throw 'The destination must be a different repository.'
}

New-Item -ItemType Directory -Path $destination -Force | Out-Null
Copy-Item -Path (Join-Path $source '*') -Destination $destination -Recurse -Force
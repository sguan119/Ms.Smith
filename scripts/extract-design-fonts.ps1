param(
  [string]$DesignFile = "Whiteboard Designs.html",
  [string]$OutputDirectory = "public/fonts"
)

$bundle = Get-Content -Raw -LiteralPath $DesignFile
$manifestMatch = [regex]::Match(
  $bundle,
  '<script type="__bundler/manifest">\s*(?<json>\{.*?\})\s*</script>',
  [Text.RegularExpressions.RegexOptions]::Singleline
)
if (-not $manifestMatch.Success) {
  throw "Bundled design manifest was not found in $DesignFile"
}
$manifest = $manifestMatch.Groups["json"].Value | ConvertFrom-Json
$fontMap = [ordered]@{
  "ibm-plex-mono-400.woff2" = "144cc982-e766-4a77-9f3e-2b53ddfff7a3"
  "ibm-plex-mono-500.woff2" = "830c788d-af0a-48f7-b97f-672baf14c298"
  "ibm-plex-mono-600.woff2" = "0d515674-2df8-4885-b3ff-2c8319fb3a93"
  "ibm-plex-sans-latin.woff2" = "7b844a4f-404a-4368-836a-cf68a86e5b3f"
  "ibm-plex-serif-400.woff2" = "882945de-840f-4dd4-b641-08b37daa69e8"
  "ibm-plex-serif-500.woff2" = "f32d818e-f245-4bb7-8160-8eb4ab2d65d9"
  "ibm-plex-serif-600.woff2" = "52e3faaa-6d11-4da5-8160-c10002a00b4b"
}

New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null

foreach ($entry in $fontMap.GetEnumerator()) {
  $asset = $manifest.psobject.Properties[$entry.Value].Value
  if ($asset.mime -ne "font/woff2" -or $asset.compressed) {
    throw "Unexpected font asset format for $($entry.Value)"
  }
  $target = Join-Path $OutputDirectory $entry.Key
  [IO.File]::WriteAllBytes($target, [Convert]::FromBase64String($asset.data))
}

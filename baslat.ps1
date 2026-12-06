# Bu dosya siteyi kendi bilgisayarında açar.
# Çalıştırınca tarayıcı http://localhost:8080 adresine gider.
# Kapatmak için bu pencerede Ctrl+C yap.

$kok = $PSScriptRoot
$port = 8080
$adres = "http://localhost:$port/"

$dinleyici = New-Object System.Net.HttpListener
$dinleyici.Prefixes.Add($adres)
try {
  $dinleyici.Start()
} catch {
  Write-Host "Site acilamadi. 8080 portu dolu olabilir ya da izin gerekir."
  Write-Host $_.Exception.Message
  exit 1
}

Write-Host "Tribun hazir: $adres"
Write-Host "Kapatmak icin Ctrl+C"
Start-Process $adres

$turler = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "text/javascript; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
}

while ($dinleyici.IsListening) {
  $baglam = $dinleyici.GetContext()
  $istek = $baglam.Request
  $cevap = $baglam.Response
  $yol = [Uri]::UnescapeDataString($istek.Url.LocalPath)
  if ($yol -eq "/api") {
    $hedef = $istek.QueryString["url"]
    if ($hedef -and ($hedef.StartsWith("https://site.api.espn.com/") -or $hedef.StartsWith("https://site.web.api.espn.com/") -or $hedef.StartsWith("https://www.thesportsdb.com/") -or $hedef.StartsWith("https://www.tff.org/"))) {
      try {
        $icerik = (Invoke-WebRequest -Uri $hedef -UseBasicParsing).Content
        $bayt = [Text.Encoding]::UTF8.GetBytes($icerik)
        $cevap.ContentType = if ($hedef.StartsWith("https://www.tff.org/")) { "text/html; charset=utf-8" } else { "application/json; charset=utf-8" }
        $cevap.Headers.Add("Cache-Control", "no-cache")
        $cevap.ContentLength64 = $bayt.Length
        $cevap.OutputStream.Write($bayt, 0, $bayt.Length)
      } catch {
        $cevap.StatusCode = 502
      }
      $cevap.Close()
      continue
    }
  }
  if ($yol -eq "/") { $yol = "/index.html" }

  $temiz = $yol.TrimStart("/").Replace("/", [IO.Path]::DirectorySeparatorChar)
  $dosya = [IO.Path]::GetFullPath((Join-Path $kok $temiz))

  if (-not $dosya.StartsWith($kok) -or -not (Test-Path $dosya -PathType Leaf)) {
    $cevap.StatusCode = 404
    $yazi = [Text.Encoding]::UTF8.GetBytes("Sayfa yok")
    $cevap.OutputStream.Write($yazi, 0, $yazi.Length)
    $cevap.Close()
    continue
  }

  $uzanti = [IO.Path]::GetExtension($dosya).ToLower()
  $cevap.ContentType = $turler[$uzanti]
  if (-not $cevap.ContentType) { $cevap.ContentType = "application/octet-stream" }
  $cevap.Headers.Add("Cache-Control", "no-cache")
  $bayt = [IO.File]::ReadAllBytes($dosya)
  $cevap.ContentLength64 = $bayt.Length
  $cevap.OutputStream.Write($bayt, 0, $bayt.Length)
  $cevap.Close()
}
